extends Control

# Scene hooks
@export var column_a_path: NodePath
@export var column_b_path: NodePath
@export var truck_path: NodePath
@export var truck_a_pos_path: NodePath
@export var truck_b_pos_path: NodePath
@export var branch_a_id: String = ""
@export var branch_b_id: String = ""
@export var header_a_path: NodePath
@export var header_b_path: NodePath
@export var total_a_path: NodePath
@export var total_b_path: NodePath
@export var branch_from_path: NodePath
@export var branch_to_path: NodePath
@export var product_path: NodePath
@export var bag_product_path: NodePath
@export var kilo_product_path: NodePath
@export var qty_path: NodePath
@export var restock_branch_path: NodePath
@export var restock_product_path: NodePath
@export var restock_qty_path: NodePath
@export var transfer_from_path: NodePath
@export var transfer_product_path: NodePath
@export var transfer_qty_path: NodePath
@export var btn_sale_path: NodePath
@export var btn_restock_path: NodePath
@export var btn_transfer_path: NodePath
@export var btn_convert_path: NodePath
@export var refresh_timer_path: NodePath
@export var toast_label_path: NodePath
@export var toast_timer_path: NodePath
@export var log_list_path: NodePath

var _column_a: VBoxContainer
var _column_b: VBoxContainer
var _truck: CanvasItem
var _truck_a_pos: Node
var _truck_b_pos: Node
var _supabase: SupabaseManager
var _header_a: Label
var _header_b: Label
var _total_a: Label
var _total_b: Label
var _branch_from: OptionButton
var _branch_to: OptionButton
var _product: OptionButton
var _bag_product: OptionButton
var _kilo_product: OptionButton
var _qty: LineEdit
var _restock_branch: OptionButton
var _restock_product: OptionButton
var _restock_qty: LineEdit
var _transfer_from: OptionButton
var _transfer_product: OptionButton
var _transfer_qty: LineEdit
var _btn_sale: Button
var _btn_restock: Button
var _btn_transfer: Button
var _btn_convert: Button
var _refresh_timer: Timer
var _toast_label: Label
var _toast_timer: Timer
var _log_list: VBoxContainer

func _ready() -> void:
	# Provide safe defaults if NodePaths were cleared in the Inspector.
	if column_a_path == NodePath(""):
		column_a_path = NodePath("HBoxContainer/PanelA/PanelABox/ColumnA")
	if column_b_path == NodePath(""):
		column_b_path = NodePath("HBoxContainer/PanelB/PanelBBox/ColumnB")
	if truck_path == NodePath(""):
		truck_path = NodePath("Truck")
	if truck_a_pos_path == NodePath(""):
		truck_a_pos_path = NodePath("TruckStart")
	if truck_b_pos_path == NodePath(""):
		truck_b_pos_path = NodePath("TruckEnd")
	if header_a_path == NodePath(""):
		header_a_path = NodePath("HBoxContainer/PanelA/PanelABox/HeaderA")
	if header_b_path == NodePath(""):
		header_b_path = NodePath("HBoxContainer/PanelB/PanelBBox/HeaderB")
	if total_a_path == NodePath(""):
		total_a_path = NodePath("HBoxContainer/PanelA/PanelABox/TotalA")
	if total_b_path == NodePath(""):
		total_b_path = NodePath("HBoxContainer/PanelB/PanelBBox/TotalB")
	if branch_from_path == NodePath(""):
		branch_from_path = NodePath("ModeTabs/Sale/Branch")
	if branch_to_path == NodePath(""):
		branch_to_path = NodePath("ModeTabs/Transfer/ToBranch")
	if product_path == NodePath(""):
		product_path = NodePath("ModeTabs/Sale/Product")
	if bag_product_path == NodePath(""):
		bag_product_path = NodePath("ModeTabs/Restock/BagProduct")
	if kilo_product_path == NodePath(""):
		kilo_product_path = NodePath("ModeTabs/Restock/KiloProduct")
	if qty_path == NodePath(""):
		qty_path = NodePath("ModeTabs/Sale/Qty")
	if restock_branch_path == NodePath(""):
		restock_branch_path = NodePath("ModeTabs/Restock/Branch")
	if restock_product_path == NodePath(""):
		restock_product_path = NodePath("ModeTabs/Restock/Product")
	if restock_qty_path == NodePath(""):
		restock_qty_path = NodePath("ModeTabs/Restock/Qty")
	if transfer_from_path == NodePath(""):
		transfer_from_path = NodePath("ModeTabs/Transfer/FromBranch")
	if transfer_product_path == NodePath(""):
		transfer_product_path = NodePath("ModeTabs/Transfer/Product")
	if transfer_qty_path == NodePath(""):
		transfer_qty_path = NodePath("ModeTabs/Transfer/Qty")
	if btn_sale_path == NodePath(""):
		btn_sale_path = NodePath("ModeTabs/Sale/BtnSale")
	if btn_restock_path == NodePath(""):
		btn_restock_path = NodePath("ModeTabs/Restock/BtnRestock")
	if btn_transfer_path == NodePath(""):
		btn_transfer_path = NodePath("ModeTabs/Transfer/BtnTransfer")
	if btn_convert_path == NodePath(""):
		btn_convert_path = NodePath("ModeTabs/Restock/BtnConvert")
	if refresh_timer_path == NodePath(""):
		refresh_timer_path = NodePath("AutoRefresh")
	if toast_label_path == NodePath(""):
		toast_label_path = NodePath("Toast")
	if toast_timer_path == NodePath(""):
		toast_timer_path = NodePath("ToastTimer")
	if log_list_path == NodePath(""):
		log_list_path = NodePath("HBoxContainer/PanelLog/PanelLogBox/LogList")

	_column_a = get_node(column_a_path)
	_column_b = get_node(column_b_path)
	_truck = get_node(truck_path)
	_truck_a_pos = get_node(truck_a_pos_path)
	_truck_b_pos = get_node(truck_b_pos_path)
	_header_a = get_node_or_null(header_a_path)
	_header_b = get_node_or_null(header_b_path)
	_total_a = get_node_or_null(total_a_path)
	_total_b = get_node_or_null(total_b_path)
	_branch_from = get_node(branch_from_path)
	_branch_to = get_node(branch_to_path)
	_product = get_node(product_path)
	_bag_product = get_node(bag_product_path)
	_kilo_product = get_node(kilo_product_path)
	_qty = get_node(qty_path)
	_restock_branch = get_node(restock_branch_path)
	_restock_product = get_node(restock_product_path)
	_restock_qty = get_node(restock_qty_path)
	_transfer_from = get_node(transfer_from_path)
	_transfer_product = get_node(transfer_product_path)
	_transfer_qty = get_node(transfer_qty_path)
	_btn_sale = get_node(btn_sale_path)
	_btn_restock = get_node(btn_restock_path)
	_btn_transfer = get_node(btn_transfer_path)
	_btn_convert = get_node(btn_convert_path)
	_refresh_timer = get_node_or_null(refresh_timer_path)
	_toast_label = get_node_or_null(toast_label_path)
	_toast_timer = get_node_or_null(toast_timer_path)
	_log_list = get_node_or_null(log_list_path)

	_supabase = get_node_or_null("/root/SupabaseManager")
	if _supabase == null:
		_supabase = SupabaseManager.new()
		get_tree().root.add_child(_supabase)

	await _load_branches()
	await _load_products()
	_wire_controls()

	if _refresh_timer != null:
		_refresh_timer.timeout.connect(_on_refresh_timeout)
	if _toast_timer != null:
		_toast_timer.timeout.connect(_on_toast_timeout)

	if branch_a_id != "" and branch_b_id != "":
		await get_tree().process_frame
		await refresh_branch_columns(branch_a_id, branch_b_id)
	await refresh_transactions()

func refresh_branch_columns(branch_a_id_value: String, branch_b_id_value: String) -> void:
	# Pull live inventory and render both columns.
	if _header_a != null:
		_header_a.text = await _supabase.get_branch_name(branch_a_id_value)
	if _header_b != null:
		_header_b.text = await _supabase.get_branch_name(branch_b_id_value)
	var stock_a = await _supabase.get_branch_stock(branch_a_id_value)
	var stock_b = await _supabase.get_branch_stock(branch_b_id_value)
	var total_a := _render_column(_column_a, stock_a)
	var total_b := _render_column(_column_b, stock_b)
	if _total_a != null:
		_total_a.text = "Total: ₱%.2f" % total_a
	if _total_b != null:
		_total_b.text = "Total: ₱%.2f" % total_b

func on_transaction_recorded(tx: Dictionary) -> void:
	# Hook this to your transaction flow.
	if tx.get("type", "") == "Transfer":
		_animate_truck()

func _render_column(column: VBoxContainer, stocks: Array) -> float:
	# Simple list renderer with low-stock highlight.
	var total_value := 0.0
	for child in column.get_children():
		child.queue_free()
	if stocks.size() == 0:
		var empty_label := Label.new()
		empty_label.text = "No stock data"
		empty_label.add_theme_color_override("font_color", Color(0.8, 0.8, 0.8))
		column.add_child(empty_label)
		return total_value
	for row in stocks:
		var label := Label.new()
		var qty := float(row.get("stock_level", 0))
		var product: Dictionary = row.get("product", {})
		var product_name: String = str(product.get("brand", "Product"))
		var category: String = str(product.get("category", ""))
		var base_weight := float(product.get("base_weight_kg", 1))
		var price := float(product.get("price_per_unit", 0))
		var unit := "Bag" if base_weight >= 10.0 else "Kilo"
		var tag := "[%s | %s]" % [category, unit] if category != "" else "[%s]" % unit
		var price_text := ""
		var row_total_text := ""
		if price > 0:
			price_text = "₱%.2f/%s" % [price, unit.to_lower()]
			var row_total := qty * price
			total_value += row_total
			row_total_text = "₱%.2f" % row_total
		var line := "%s  %s  Qty:%s" % [product_name, tag, qty]
		if price_text != "":
			line += "  " + price_text + "  =  " + row_total_text
		label.text = line
		if qty < 10:
			label.add_theme_color_override("font_color", Color.RED)
		column.add_child(label)
	return total_value

func _animate_truck() -> void:
	if _truck == null:
		return
	var tween := create_tween()
	_truck.global_position = _truck_a_pos.global_position
	_truck.show()
	tween.tween_property(_truck, "global_position", _truck_b_pos.global_position, 1.2).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	tween.finished.connect(func():
		_truck.hide()
	)

func _on_refresh_timeout() -> void:
	if branch_a_id != "" and branch_b_id != "":
		await refresh_branch_columns(branch_a_id, branch_b_id)
	await refresh_transactions()

func refresh_transactions() -> void:
	if _log_list == null:
		return
	for child in _log_list.get_children():
		child.queue_free()
	var txs: Array = await _supabase.list_transactions(10)
	if txs.size() == 0:
		var empty := Label.new()
		empty.text = "No transactions yet"
		empty.add_theme_color_override("font_color", Color(0.8, 0.8, 0.8))
		_log_list.add_child(empty)
		return
	for tx in txs:
		var line := Label.new()
		var ttype := str(tx.get("type", ""))
		var qty := float(tx.get("quantity", 0))
		var from_branch := ""
		var to_branch := ""
		var from_obj: Variant = tx.get("from", null)
		var to_obj: Variant = tx.get("to", null)
		if from_obj is Dictionary:
			from_branch = str(from_obj.get("name", ""))
		if to_obj is Dictionary:
			to_branch = str(to_obj.get("name", ""))
		var product_obj: Variant = tx.get("product", null)
		var product_name := ""
		if product_obj is Dictionary:
			product_name = str(product_obj.get("brand", "Product"))
		var arrow := "->" if to_branch != "" else ""
		var where := "%s %s %s" % [from_branch, arrow, to_branch]
		if where.strip_edges() == "":
			where = "-"
		line.text = "%s - %s - %s - %s" % [ttype, product_name, qty, where]
		_log_list.add_child(line)

func _load_branches() -> void:
	var branches: Array = await _supabase.list_branches()
	_branch_from.clear()
	_branch_to.clear()
	_restock_branch.clear()
	_transfer_from.clear()
	for b in branches:
		var branch_name := str(b.get("name", "Branch"))
		var id := str(b.get("id", ""))
		var idx_from := _branch_from.get_item_count()
		_branch_from.add_item(branch_name)
		_branch_from.set_item_metadata(idx_from, id)
		var idx_to := _branch_to.get_item_count()
		_branch_to.add_item(branch_name)
		_branch_to.set_item_metadata(idx_to, id)
		var idx_restock := _restock_branch.get_item_count()
		_restock_branch.add_item(branch_name)
		_restock_branch.set_item_metadata(idx_restock, id)
		var idx_transfer := _transfer_from.get_item_count()
		_transfer_from.add_item(branch_name)
		_transfer_from.set_item_metadata(idx_transfer, id)
	if _branch_from.get_item_count() > 0:
		_branch_from.select(0)
	if _branch_to.get_item_count() > 1:
		_branch_to.select(1)
	if _restock_branch.get_item_count() > 0:
		_restock_branch.select(0)
	if _transfer_from.get_item_count() > 0:
		_transfer_from.select(0)
	branch_a_id = _get_selected_id(_branch_from)
	branch_b_id = _get_selected_id(_branch_to)

func _load_products() -> void:
	var products: Array = await _supabase.list_products()
	_product.clear()
	_bag_product.clear()
	_kilo_product.clear()
	_restock_product.clear()
	_transfer_product.clear()
	for p in products:
		var product_name := str(p.get("brand", "Product"))
		var id := str(p.get("id", ""))
		var base_weight := float(p.get("base_weight_kg", 1))
		var category := str(p.get("category", ""))
		var price := float(p.get("price_per_unit", 0))
		var meta := {"id": id, "brand": product_name, "category": category, "base_weight_kg": base_weight, "price_per_unit": price}
		var idx := _product.get_item_count()
		_product.add_item(product_name)
		_product.set_item_metadata(idx, meta)
		var idx_bag := _bag_product.get_item_count()
		_bag_product.add_item(product_name)
		_bag_product.set_item_metadata(idx_bag, meta)
		var idx_kilo := _kilo_product.get_item_count()
		_kilo_product.add_item(product_name)
		_kilo_product.set_item_metadata(idx_kilo, meta)
		var idx_restock := _restock_product.get_item_count()
		_restock_product.add_item(product_name)
		_restock_product.set_item_metadata(idx_restock, meta)
		var idx_transfer := _transfer_product.get_item_count()
		_transfer_product.add_item(product_name)
		_transfer_product.set_item_metadata(idx_transfer, meta)
	if _product.get_item_count() > 0:
		_product.select(0)
	if _bag_product.get_item_count() > 0:
		_bag_product.select(0)
	if _kilo_product.get_item_count() > 1:
		_kilo_product.select(1)
	if _restock_product.get_item_count() > 0:
		_restock_product.select(0)
	if _transfer_product.get_item_count() > 0:
		_transfer_product.select(0)

func _wire_controls() -> void:
	_branch_from.item_selected.connect(_on_branch_from_selected)
	_branch_to.item_selected.connect(_on_branch_to_selected)
	_restock_branch.item_selected.connect(_on_restock_branch_selected)
	_transfer_from.item_selected.connect(_on_transfer_from_selected)
	_btn_sale.pressed.connect(_on_sale_pressed)
	_btn_restock.pressed.connect(_on_restock_pressed)
	_btn_transfer.pressed.connect(_on_transfer_pressed)
	_btn_convert.pressed.connect(_on_convert_pressed)

func _on_branch_from_selected(_idx: int) -> void:
	branch_a_id = _get_selected_id(_branch_from)
	await refresh_branch_columns(branch_a_id, branch_b_id)

func _on_branch_to_selected(_idx: int) -> void:
	branch_b_id = _get_selected_id(_branch_to)
	await refresh_branch_columns(branch_a_id, branch_b_id)

func _on_restock_branch_selected(_idx: int) -> void:
	branch_a_id = _get_selected_id(_restock_branch)
	await refresh_branch_columns(branch_a_id, branch_b_id)

func _on_transfer_from_selected(_idx: int) -> void:
	branch_a_id = _get_selected_id(_transfer_from)
	await refresh_branch_columns(branch_a_id, branch_b_id)

func _on_sale_pressed() -> void:
	await _submit_transaction("Sale")

func _on_restock_pressed() -> void:
	await _submit_transaction("Restock")

func _on_transfer_pressed() -> void:
	await _submit_transaction("Transfer")

func _on_convert_pressed() -> void:
	await _submit_conversion()

func _submit_transaction(tx_type: String) -> void:
	var from_id: Variant = null
	var to_id: Variant = null
	var product_id := ""
	var qty := 0.0
	if tx_type == "Sale":
		from_id = _get_selected_id(_branch_from)
		product_id = str(_get_selected_meta(_product).get("id", ""))
		qty = _get_qty_field(_qty)
	elif tx_type == "Restock":
		to_id = _get_selected_id(_restock_branch)
		product_id = str(_get_selected_meta(_restock_product).get("id", ""))
		qty = _get_qty_field(_restock_qty)
	elif tx_type == "Transfer":
		from_id = _get_selected_id(_transfer_from)
		to_id = _get_selected_id(_branch_to)
		product_id = str(_get_selected_meta(_transfer_product).get("id", ""))
		qty = _get_qty_field(_transfer_qty)
	if product_id == "" or qty <= 0:
		return
	var params := {
		"type": tx_type,
		"from_branch": from_id,
		"to_branch": to_id,
		"product_id": product_id,
		"quantity": qty
	}
	var ok := await _supabase.record_transaction(params)
	if ok:
		_show_toast("%s saved" % tx_type)
		if tx_type == "Transfer":
			_animate_truck()
		await refresh_branch_columns(branch_a_id, branch_b_id)
		await refresh_transactions()

func _submit_conversion() -> void:
	var branch_id := _get_selected_id(_restock_branch)
	var bag_meta: Dictionary = _get_selected_meta(_bag_product)
	var kilo_meta: Dictionary = _get_selected_meta(_kilo_product)
	var bag_id := str(bag_meta.get("id", ""))
	var kilo_id := str(kilo_meta.get("id", ""))
	var bag_size := float(bag_meta.get("base_weight_kg", 50))
	if branch_id == "" or bag_id == "" or kilo_id == "":
		return
	var params := {
		"type": "Restock",
		"from_branch": branch_id,
		"to_branch": branch_id,
		"product_id": kilo_id,
		"quantity": bag_size,
		"conversion": {
			"mode": "bag_to_kilo",
			"bag_product_id": bag_id,
			"kilo_product_id": kilo_id,
			"bag_size_kg": bag_size
		}
	}
	var ok := await _supabase.record_transaction(params)
	if ok:
		_show_toast("Converted bag to kilo")
		await refresh_branch_columns(branch_a_id, branch_b_id)
		await refresh_transactions()

func _get_selected_id(option: OptionButton) -> String:
	var idx := option.get_selected()
	if idx < 0:
		return ""
	return str(option.get_item_metadata(idx))

func _get_selected_meta(option: OptionButton) -> Dictionary:
	var idx := option.get_selected()
	if idx < 0:
		return {}
	var meta: Variant = option.get_item_metadata(idx)
	if meta is Dictionary:
		return meta
	return {}

func _get_qty_field(field: LineEdit) -> float:
	var text := field.text.strip_edges()
	var value: float = text.to_float() if text != "" else 0.0
	return max(0.0, value)

func _show_toast(message: String) -> void:
	if _toast_label == null or _toast_timer == null:
		return
	_toast_label.text = message
	_toast_label.show()
	_toast_timer.start()

func _on_toast_timeout() -> void:
	if _toast_label != null:
		_toast_label.hide()
