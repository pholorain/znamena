extends Control

const MenuView = preload("res://scripts/game/menu_view.gd")
const TableView = preload("res://scripts/game/table_view.gd")
const Catalog = preload("res://scripts/engine/catalog.gd")
const Art = preload("res://scripts/game/theme.gd")

var _menu: Control
var _table: Control
var _rules: Control
var _safe := Rect2()


func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_menu = MenuView.new()
	_menu.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(_menu)
	_table = TableView.new()
	_table.set_anchors_preset(Control.PRESET_FULL_RECT)
	_table.visible = false
	add_child(_table)
	_rules = _build_rules()
	add_child(_rules)
	_menu.start_pressed.connect(_start)
	_menu.rules_pressed.connect(func(): _rules.visible = true)
	_table.exited.connect(_leave)
	_table.rematch_requested.connect(_rematch)
	_apply_safe()


func _process(_delta: float) -> void:
	var next := _safe_rect()
	if next != _safe:
		_safe = next
		_menu.apply_safe(_safe)
		_table.apply_safe(_safe)
	if _table.visible:
		_table.tick()


func _start(faction: String, leader_id: String) -> void:
	_rules.visible = false
	_menu.visible = false
	_table.visible = true
	_table.begin(faction, leader_id)


func _leave() -> void:
	_table.visible = false
	_menu.visible = true


func _rematch() -> void:
	if _table.state == null:
		return
	_table.begin(str(_table.state.player.faction), str(_table.state.player.leaderId))


func _back() -> void:
	if _rules.visible:
		_rules.visible = false
		return
	if _table.visible:
		if _table.close_overlay():
			return
		_leave()
		return
	get_tree().quit()


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("ui_cancel"):
		_back()
		get_viewport().set_input_as_handled()


func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_GO_BACK_REQUEST:
		_back()
	elif what == NOTIFICATION_RESIZED or what == NOTIFICATION_APPLICATION_RESUMED:
		_apply_safe()


func _apply_safe() -> void:
	_safe = _safe_rect()
	if _menu:
		_menu.apply_safe(_safe)
	if _table:
		_table.apply_safe(_safe)


func _safe_rect() -> Rect2:
	var vp := get_viewport_rect().size
	if vp.x < 2.0 or vp.y < 2.0:
		return Rect2(12, 12, 800, 400)
	var screen := DisplayServer.get_display_safe_area()
	var win := DisplayServer.window_get_size()
	if win.x <= 1 or win.y <= 1 or screen.size.x <= 0:
		return Rect2(Vector2(12, 12), vp - Vector2(24, 24))
	var sx := vp.x / float(win.x)
	var sy := vp.y / float(win.y)
	var left := float(screen.position.x) * sx
	var top := float(screen.position.y) * sy
	var right := vp.x - float(win.x - screen.end.x) * sx
	var bottom := vp.y - float(win.y - screen.end.y) * sy
	var rect := Rect2(left, top, right - left, bottom - top)
	rect = rect.intersection(Rect2(Vector2.ZERO, vp))
	if rect.size.x < 40.0 or rect.size.y < 40.0:
		return Rect2(Vector2(8, 8), vp - Vector2(16, 16))
	return rect.grow(-4)


func _build_rules() -> Control:
	var dim := ColorRect.new()
	dim.color = Color(0, 0, 0, 0.55)
	dim.visible = false
	dim.set_anchors_preset(Control.PRESET_FULL_RECT)
	dim.gui_input.connect(func(event):
		if event is InputEventMouseButton and event.pressed:
			dim.visible = false
	)
	var panel := Panel.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.04, 0.043, 0.05, 0.96)
	sb.border_color = Color(0.957, 0.937, 0.902, 0.28)
	sb.set_border_width_all(1)
	sb.set_content_margin_all(16)
	panel.add_theme_stylebox_override("panel", sb)
	panel.set_anchors_preset(Control.PRESET_CENTER)
	panel.offset_left = -320
	panel.offset_top = -220
	panel.offset_right = 320
	panel.offset_bottom = 220
	dim.add_child(panel)
	var scroll := ScrollContainer.new()
	scroll.set_anchors_preset(Control.PRESET_FULL_RECT)
	scroll.offset_left = 12
	scroll.offset_top = 12
	scroll.offset_right = -12
	scroll.offset_bottom = -12
	panel.add_child(scroll)
	var box := VBoxContainer.new()
	box.custom_minimum_size = Vector2(580, 0)
	scroll.add_child(box)
	var title := Label.new()
	title.text = "Как держать знамя"
	title.add_theme_font_override("font", Art.display(600))
	title.add_theme_font_size_override("font_size", 32)
	title.add_theme_color_override("font_color", Art.IVORY)
	box.add_child(title)
	for rule in Catalog.RULES:
		var head := Label.new()
		head.text = str(rule.title)
		head.add_theme_font_override("font", Art.display(600))
		head.add_theme_font_size_override("font_size", 22)
		head.add_theme_color_override("font_color", Art.IVORY)
		box.add_child(head)
		var body := Label.new()
		body.text = str(rule.body)
		body.add_theme_font_override("font", Art.sans(500))
		body.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		body.custom_minimum_size = Vector2(560, 0)
		body.add_theme_color_override("font_color", Color(0.85, 0.82, 0.74))
		box.add_child(body)
	return dim
