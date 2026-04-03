extends Node
class_name SupabaseManager

signal request_failed(message: String)

var _rest_url := ""
var _anon_key := ""
var _env_cache: Dictionary = {}

func _ready() -> void:
	# Singleton startup: create one HTTPRequest and load env vars.
	var base_url := _require_env("SUPABASE_URL")
	if base_url.ends_with("/"):
		base_url = base_url.substr(0, base_url.length() - 1)
	_rest_url = base_url + "/rest/v1"
	_anon_key = _require_env("SUPABASE_ANON_KEY")

func _require_env(key: String) -> String:
	var value := OS.get_environment(key)
	if value == "":
		_load_env_file_once()
		value = str(_env_cache.get(key, ""))
	if value == "":
		push_error("Missing environment variable: %s" % key)
	return value

func _load_env_file_once() -> void:
	if _env_cache.size() > 0:
		return
	var paths := ["res://.env", "user://.env"]
	for path in paths:
		if FileAccess.file_exists(path):
			var f := FileAccess.open(path, FileAccess.READ)
			if f:
				while not f.eof_reached():
					var line := f.get_line().strip_edges()
					if line == "" or line.begins_with("#"):
						continue
					var eq := line.find("=")
					if eq == -1:
						continue
					var k := line.substr(0, eq).strip_edges()
					var v := line.substr(eq + 1, line.length()).strip_edges()
					if v.begins_with("\"") and v.ends_with("\""):
						v = v.substr(1, v.length() - 2)
					_env_cache[k] = v

func _headers() -> PackedStringArray:
	# REST headers for Supabase PostgREST
	return [
		"apikey: %s" % _anon_key,
		"Authorization: Bearer %s" % _anon_key,
		"Content-Type: application/json",
		"Prefer: return=representation"
	]

func _request(method: int, path: String, query: String = "", body: Dictionary = {}) -> Variant:
	# Unified request helper with JSON parse and error signaling.
	if _rest_url == "" or _anon_key == "":
		emit_signal("request_failed", "Supabase URL/Key missing. Restart Godot after setx.")
		return {}
	var url := _rest_url + path
	if query != "":
		url += "?" + query
	var payload := ""
	if body.size() > 0:
		payload = JSON.stringify(body)
	var http := HTTPRequest.new()
	add_child(http)
	var err := http.request(url, _headers(), method, payload)
	if err != OK:
		emit_signal("request_failed", "HTTP request error: %s" % err)
		http.queue_free()
		return {}
	var result: Array = await http.request_completed
	http.queue_free()
	var response_code: int = result[1]
	var response_body: PackedByteArray = result[3]
	var text := response_body.get_string_from_utf8()
	if response_code < 200 or response_code >= 300:
		emit_signal("request_failed", "HTTP %s: %s" % [response_code, text])
		return {}
	if text == "":
		return {}
	var parsed: Variant = JSON.parse_string(text)
	if parsed == null:
		return {}
	return parsed

func get_base_url() -> String:
	return _rest_url

func get_key_length() -> int:
	return _anon_key.length()

func get_key_issuer() -> String:
	var parts := _anon_key.split(".")
	if parts.size() < 2:
		return ""
	var payload_b64 := parts[1]
	# base64url -> base64
	payload_b64 = payload_b64.replace("-", "+").replace("_", "/")
	while payload_b64.length() % 4 != 0:
		payload_b64 += "="
	var raw := Marshalls.base64_to_raw(payload_b64)
	var text := raw.get_string_from_utf8()
	var parsed: Variant = JSON.parse_string(text)
	if parsed is Dictionary and parsed.has("iss"):
		return str(parsed["iss"])
	return ""

func get_branch_stock(branch_id: String) -> Array:
	# RLS-friendly: scoped by branch_id with minimal columns
	var query := "select=stock_level,product:products(brand,category,base_weight_kg,price_per_unit)&branch_id=eq.%s" % branch_id
	var data: Variant = await _request(HTTPClient.METHOD_GET, "/inventory", query)
	if not (data is Array):
		return []
	return data

func get_branch_name(branch_id: String) -> String:
	var data: Variant = await _request(HTTPClient.METHOD_GET, "/branches", "select=name&id=eq.%s" % branch_id)
	if data is Array and data.size() > 0:
		return str(data[0].get("name", "Branch"))
	return "Branch"

func list_branches() -> Array:
	var data: Variant = await _request(HTTPClient.METHOD_GET, "/branches", "select=id,name&order=name.asc")
	if data is Array:
		return data
	return []

func list_products() -> Array:
	var data: Variant = await _request(HTTPClient.METHOD_GET, "/products", "select=id,brand,category,base_weight_kg,price_per_unit&order=brand.asc")
	if data is Array:
		return data
	return []

func list_transactions(limit: int = 10) -> Array:
	var query := "select=type,quantity,created_at,from:branches!transactions_from_branch_fkey(name),to:branches!transactions_to_branch_fkey(name),product:products(brand)&order=created_at.desc&limit=%s" % limit
	var data: Variant = await _request(HTTPClient.METHOD_GET, "/transactions", query)
	if data is Array:
		return data
	return []

func record_transaction(params: Dictionary) -> bool:
	# Expected params keys:
	# type, from_branch, to_branch, product_id, quantity
	# Optional conversion: {mode:"bag_to_kilo", bag_product_id, kilo_product_id, bag_size_kg}
	var tx := {
		"type": params.get("type", ""),
		"from_branch": params.get("from_branch", null),
		"to_branch": params.get("to_branch", null),
		"product_id": params.get("product_id", null),
		"quantity": params.get("quantity", 0)
	}
	var inserted: Variant = await _request(HTTPClient.METHOD_POST, "/transactions", "", tx)
	if inserted == {}:
		return false

	var tx_type: String = str(tx.get("type", ""))
	if tx_type == "Sale":
		await _adjust_inventory(tx["from_branch"], tx["product_id"], -float(tx["quantity"]))
	elif tx_type == "Restock":
		var branch_id: String = str(tx.get("to_branch", "")) if tx.get("to_branch", null) != null else str(tx.get("from_branch", ""))
		await _adjust_inventory(branch_id, tx["product_id"], float(tx["quantity"]))
	elif tx_type == "Transfer":
		await _adjust_inventory(tx["from_branch"], tx["product_id"], -float(tx["quantity"]))
		await _adjust_inventory(tx["to_branch"], tx["product_id"], float(tx["quantity"]))

	var conversion: Dictionary = params.get("conversion", {})
	if conversion.get("mode", "") == "bag_to_kilo":
		# Conversion rule: open 1 bag -> add bag_size_kg kilos
		var bag_product_id: String = conversion.get("bag_product_id", "")
		var kilo_product_id: String = conversion.get("kilo_product_id", "")
		var bag_size_kg := float(conversion.get("bag_size_kg", 50))
		var branch_id: String = params.get("from_branch", "")
		if bag_product_id != "" and kilo_product_id != "" and branch_id != "":
			await _adjust_inventory(branch_id, bag_product_id, -1.0)
			await _adjust_inventory(branch_id, kilo_product_id, bag_size_kg)

	return true

func _adjust_inventory(branch_id: String, product_id: String, delta: float) -> void:
	if branch_id == "" or product_id == "":
		return
	var query := "select=stock_level&branch_id=eq.%s&product_id=eq.%s" % [branch_id, product_id]
	var rows: Variant = await _request(HTTPClient.METHOD_GET, "/inventory", query)
	var current := 0.0
	if rows is Array and rows.size() > 0:
		current = float(rows[0].get("stock_level", 0))
	var next_value: float = max(0.0, current + delta)
	var patch: Dictionary = {"stock_level": next_value, "updated_at": Time.get_datetime_string_from_system()}
	await _request(HTTPClient.METHOD_PATCH, "/inventory", "branch_id=eq.%s&product_id=eq.%s" % [branch_id, product_id], patch)
