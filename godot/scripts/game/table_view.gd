extends Control

const Rules = preload("res://scripts/engine/engine.gd")
const Catalog = preload("res://scripts/engine/catalog.gd")
const Ai = preload("res://scripts/engine/ai.gd")
const Art = preload("res://scripts/game/theme.gd")
const CardView = preload("res://scripts/game/card_view.gd")

signal exited
signal rematch_requested

var state = null
var safe := Rect2()

var _display: Font
var _sans: Font
var _card_font: Font
var _bg: TextureRect
var _shade: ColorRect
var _opp_seat: Control
var _you_seat: Control
var _opp_name: Label
var _you_name: Label
var _opp_title: Label
var _you_title: Label
var _opp_total: Label
var _you_total: Label
var _opp_lives: Control
var _you_lives: Control
var _opp_pass: Label
var _you_pass: Label
var _round_mark: Label
var _pill: HBoxContainer
var _leader_button: Button
var _discard_button: Button
var _rules_button: Button
var _resign_button: Button
var _pass_button: Button
var _foe: Control
var _board: Control
var _score_col: Control
var _rows: Array = []
var _hand: Control
var _deck: Control
var _deck_count: Label
var _choice: HBoxContainer
var _look: Label
var _flash: Control
var _overlay: Control
var _panel: Control
var _views := {}
var _ai_at := -1
var _log_ready := false
var _log_head = null
var _flash_tween: Tween


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_display = Art.display(600)
	_sans = Art.sans(500)
	_card_font = Art.card_font(700)
	_bg = TextureRect.new()
	_bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_bg.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_bg.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_bg.texture = Art.ui("yard.jpg")
	add_child(_bg)
	_shade = ColorRect.new()
	_shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_shade.color = Color(0, 0, 0, 0)
	var shade_mat := ShaderMaterial.new()
	shade_mat.shader = load("res://shaders/vignette.gdshader")
	_shade.material = shade_mat
	add_child(_shade)
	_opp_seat = _make_seat(true)
	_you_seat = _make_seat(false)
	_pill = HBoxContainer.new()
	_pill.add_theme_constant_override("separation", 14)
	_pill.mouse_filter = Control.MOUSE_FILTER_STOP
	var pill_style := StyleBoxFlat.new()
	pill_style.bg_color = Color(0.03, 0.024, 0.016, 0.62)
	pill_style.set_corner_radius_all(20)
	pill_style.content_margin_left = 12
	pill_style.content_margin_right = 12
	pill_style.content_margin_top = 4
	pill_style.content_margin_bottom = 4
	var pill_panel := PanelContainer.new()
	pill_panel.add_theme_stylebox_override("panel", pill_style)
	pill_panel.add_child(_pill)
	pill_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(pill_panel)
	_pill.set_meta("host", pill_panel)
	_leader_button = _text_button("")
	_discard_button = _text_button("Сброс")
	_rules_button = _text_button("Как играть")
	_resign_button = _text_button("Сдаться")
	_pill.add_child(_leader_button)
	_pill.add_child(_discard_button)
	_pill.add_child(_rules_button)
	_pill.add_child(_resign_button)
	_leader_button.pressed.connect(func(): _act({"type": "leader"}))
	_discard_button.pressed.connect(func(): _open_modal("discard"))
	_rules_button.pressed.connect(func(): _open_modal("rules"))
	_resign_button.pressed.connect(func(): _act({"type": "resign"}))
	_foe = Control.new()
	_foe.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_foe)
	_pass_button = Button.new()
	_pass_button.focus_mode = Control.FOCUS_NONE
	_pass_button.add_theme_font_override("font", _display)
	_pass_button.add_theme_font_size_override("font_size", 18)
	_pass_button.add_theme_color_override("font_color", Art.IVORY)
	_pass_button.add_theme_color_override("font_disabled_color", Color(1, 1, 1, 0.35))
	var pass_style := StyleBoxFlat.new()
	pass_style.bg_color = Color(0.03, 0.024, 0.016, 0.72)
	pass_style.border_color = Color(0.95, 0.83, 0.54, 0.7)
	pass_style.set_border_width_all(1)
	pass_style.set_corner_radius_all(2)
	pass_style.content_margin_left = 14
	pass_style.content_margin_right = 14
	for style_name in ["normal", "hover", "pressed", "disabled", "focus"]:
		_pass_button.add_theme_stylebox_override(style_name, pass_style)
	_pass_button.pressed.connect(_on_pass)
	add_child(_pass_button)
	_board = Control.new()
	_board.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_board)
	_score_col = Control.new()
	_score_col.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_score_col)
	for spec in [
		{"side": "opponent", "row": "siege"},
		{"side": "opponent", "row": "field"},
		{"side": "player", "row": "field"},
		{"side": "player", "row": "siege"},
	]:
		var row := Control.new()
		row.mouse_filter = Control.MOUSE_FILTER_STOP
		var weather := ColorRect.new()
		weather.mouse_filter = Control.MOUSE_FILTER_IGNORE
		weather.color = Color(0, 0, 0, 0)
		var mat := ShaderMaterial.new()
		mat.shader = load("res://shaders/weather.gdshader")
		weather.material = mat
		weather.visible = false
		row.add_child(weather)
		var particles := CPUParticles2D.new()
		particles.amount = 28
		particles.lifetime = 1.6
		particles.explosiveness = 0.0
		particles.randomness = 0.4
		particles.emission_shape = CPUParticles2D.EMISSION_SHAPE_RECTANGLE
		particles.direction = Vector2(0, 1)
		particles.spread = 18
		particles.gravity = Vector2(0, 40)
		particles.scale_amount_min = 1.0
		particles.scale_amount_max = 2.2
		particles.color = Color(0.9, 0.95, 1, 0.7)
		particles.emitting = false
		row.add_child(particles)
		var side_name := str(spec.side)
		var row_name := str(spec.row)
		row.gui_input.connect(func(event): _on_row_input(event, side_name, row_name))
		_board.add_child(row)
		var score := Label.new()
		score.add_theme_font_override("font", _display)
		score.add_theme_color_override("font_color", Color("f0d48a"))
		score.add_theme_constant_override("outline_size", 5)
		score.add_theme_color_override("font_outline_color", Color(0.1, 0.07, 0.04, 0.95))
		score.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		score.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		_score_col.add_child(score)
		var note := Label.new()
		note.add_theme_font_override("font", _display)
		note.add_theme_font_size_override("font_size", 11)
		note.add_theme_color_override("font_color", Color("d5e4ee"))
		note.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		_score_col.add_child(note)
		_rows.append({"control": row, "weather": weather, "particles": particles, "side": side_name, "row": row_name, "score": score, "note": note})
	_hand = Control.new()
	_hand.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_hand)
	_deck = Control.new()
	_deck.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_deck)
	for i in 3:
		var slip := Panel.new()
		var back := StyleBoxFlat.new()
		back.bg_color = Color("241c16")
		back.border_color = Color("c6a15a")
		back.set_border_width_all(2)
		back.set_corner_radius_all(4)
		slip.add_theme_stylebox_override("panel", back)
		slip.mouse_filter = Control.MOUSE_FILTER_IGNORE
		slip.set_meta("tilt", [-7, -2, 4][i])
		var mark := Label.new()
		mark.text = "◆"
		mark.add_theme_font_override("font", _display)
		mark.add_theme_color_override("font_color", Color("e8c56a"))
		mark.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		mark.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		mark.mouse_filter = Control.MOUSE_FILTER_IGNORE
		mark.set_anchors_preset(Control.PRESET_FULL_RECT)
		slip.add_child(mark)
		_deck.add_child(slip)
	_deck_count = Label.new()
	_deck_count.add_theme_font_override("font", _display)
	_deck_count.add_theme_color_override("font_color", Color("f6efe2"))
	_deck_count.add_theme_constant_override("outline_size", 6)
	_deck_count.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.95))
	_deck_count.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_deck_count.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_deck_count.z_index = 4
	_deck.add_child(_deck_count)
	var hud := CanvasLayer.new()
	hud.layer = 20
	add_child(hud)
	_choice = HBoxContainer.new()
	_choice.add_theme_constant_override("separation", 8)
	_choice.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.add_child(_choice)
	_look = Label.new()
	_look.add_theme_font_override("font", _sans)
	_look.add_theme_color_override("font_color", Color("f6efe2"))
	_look.add_theme_constant_override("outline_size", 4)
	_look.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.9))
	_look.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_look.clip_text = true
	hud.add_child(_look)
	_flash = _make_flash()
	hud.add_child(_flash)
	_overlay = ColorRect.new()
	_overlay.color = Color(0.03, 0.04, 0.03, 0.72)
	_overlay.visible = false
	_overlay.mouse_filter = Control.MOUSE_FILTER_STOP
	_overlay.gui_input.connect(_on_overlay_input)
	hud.add_child(_overlay)
	_panel = Panel.new()
	_panel.mouse_filter = Control.MOUSE_FILTER_STOP
	_panel.clip_contents = true
	var panel_style := StyleBoxFlat.new()
	panel_style.bg_color = Color(0.22, 0.16, 0.1, 0.55)
	panel_style.border_color = Color(0.96, 0.93, 0.86, 0.55)
	panel_style.set_border_width_all(1)
	panel_style.set_corner_radius_all(16)
	panel_style.shadow_color = Color(0, 0, 0, 0.55)
	panel_style.shadow_size = 16
	panel_style.shadow_offset = Vector2(0, 8)
	_panel.add_theme_stylebox_override("panel", panel_style)
	_overlay.add_child(_panel)
	var granite := TextureRect.new()
	granite.texture = Art.ui("granite.jpg")
	granite.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	granite.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	granite.mouse_filter = Control.MOUSE_FILTER_IGNORE
	granite.modulate = Color(1, 0.9, 0.75, 0.92)
	granite.set_meta("chrome", true)
	granite.z_index = -1
	_panel.add_child(granite)
	_apply_brush(_pass_button)


func _make_seat(far: bool) -> Control:
	var seat := Panel.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.03, 0.024, 0.016, 0.55)
	sb.set_corner_radius_all(40)
	sb.content_margin_left = 6
	sb.content_margin_right = 16
	sb.content_margin_top = 4
	sb.content_margin_bottom = 4
	seat.add_theme_stylebox_override("panel", sb)
	seat.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(seat)
	var portrait := TextureRect.new()
	portrait.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	portrait.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	var mat := ShaderMaterial.new()
	mat.shader = load("res://shaders/circle.gdshader")
	portrait.material = mat
	portrait.mouse_filter = Control.MOUSE_FILTER_IGNORE
	seat.add_child(portrait)
	var name := Label.new()
	name.add_theme_font_override("font", _display)
	name.mouse_filter = Control.MOUSE_FILTER_IGNORE
	seat.add_child(name)
	var title := Label.new()
	title.add_theme_font_override("font", _sans)
	title.add_theme_color_override("font_color", Color(0.96, 0.94, 0.89, 0.72))
	title.clip_text = true
	title.mouse_filter = Control.MOUSE_FILTER_IGNORE
	seat.add_child(title)
	var lives := Control.new()
	lives.mouse_filter = Control.MOUSE_FILTER_IGNORE
	lives.set_meta("lit", 2)
	lives.draw.connect(func(): _draw_lives(lives))
	seat.add_child(lives)
	var passed := Label.new()
	passed.text = "пас"
	passed.add_theme_font_override("font", _sans)
	passed.add_theme_font_size_override("font_size", 12)
	passed.add_theme_color_override("font_color", Art.BRASS)
	passed.visible = false
	passed.mouse_filter = Control.MOUSE_FILTER_IGNORE
	seat.add_child(passed)
	var total := Label.new()
	total.add_theme_font_override("font", _display)
	total.add_theme_color_override("font_color", Art.GOLD)
	total.mouse_filter = Control.MOUSE_FILTER_IGNORE
	seat.add_child(total)
	if far:
		_round_mark = Label.new()
		_round_mark.add_theme_font_override("font", _display)
		_round_mark.add_theme_color_override("font_color", Color(0.96, 0.94, 0.89, 0.8))
		_round_mark.mouse_filter = Control.MOUSE_FILTER_IGNORE
		seat.add_child(_round_mark)
		_opp_name = name
		_opp_title = title
		_opp_total = total
		_opp_lives = lives
		_opp_pass = passed
	else:
		_you_name = name
		_you_title = title
		_you_total = total
		_you_lives = lives
		_you_pass = passed
	seat.set_meta("portrait", portrait)
	seat.set_meta("name", name)
	seat.set_meta("title", title)
	seat.set_meta("lives", lives)
	seat.set_meta("pass", passed)
	seat.set_meta("total", total)
	seat.set_meta("far", far)
	return seat


func _draw_lives(node: Control) -> void:
	var lit := int(node.get_meta("lit", 2))
	for i in 2:
		var x := float(i) * 16.0
		var col := Color("f4ecdc") if i < lit else Color("2a241c")
		node.draw_colored_polygon(PackedVector2Array([
			Vector2(x + 6, 15),
			Vector2(x, 1),
			Vector2(x + 12, 1),
		]), col)


func _text_button(text: String) -> Button:
	var button := Button.new()
	button.text = text
	button.flat = true
	button.focus_mode = Control.FOCUS_NONE
	button.add_theme_font_override("font", _sans)
	button.add_theme_font_size_override("font_size", 15)
	button.add_theme_color_override("font_color", Color("f6efe2"))
	button.add_theme_color_override("font_hover_color", Art.IVORY)
	button.add_theme_color_override("font_disabled_color", Color(1, 1, 1, 0.28))
	var empty := StyleBoxEmpty.new()
	for style_name in ["normal", "hover", "pressed", "disabled", "focus"]:
		button.add_theme_stylebox_override(style_name, empty)
	return button


func _make_flash() -> Control:
	var host := Control.new()
	host.visible = false
	host.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var panel := Panel.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.1, 0.07, 0.04, 0.96)
	sb.border_color = Color("e8c56a")
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(12)
	sb.set_content_margin_all(12)
	panel.add_theme_stylebox_override("panel", sb)
	panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	host.add_child(panel)
	var word := Label.new()
	word.text = "ПАС"
	word.add_theme_font_override("font", _display)
	word.add_theme_font_size_override("font_size", 54)
	word.add_theme_color_override("font_color", Color("fff4d2"))
	word.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	panel.add_child(word)
	var who := Label.new()
	who.add_theme_font_override("font", _sans)
	who.add_theme_font_size_override("font_size", 16)
	who.add_theme_color_override("font_color", Art.GOLD)
	who.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	panel.add_child(who)
	host.set_meta("panel", panel)
	host.set_meta("who", who)
	host.set_meta("word", word)
	return host


func begin(faction: String, leader_id: String) -> void:
	_log_ready = false
	_log_head = null
	_ai_at = -1
	_clear_views()
	state = Rules.create_match(faction, leader_id, randi())
	visible = true
	_layout_chrome()
	_sync_cards(true)
	_refresh_chrome()


func apply_safe(rect: Rect2) -> void:
	safe = rect
	_layout_chrome()
	if state != null:
		_sync_cards(false)
		_refresh_chrome()


func tick() -> void:
	_breathe()
	if state == null or not visible:
		return
	if state.phase == "play" and state.turn == "opponent" and not state.opponent.passed:
		var now := Time.get_ticks_msec()
		if _ai_at < 0:
			_ai_at = now + 880
		elif now >= _ai_at:
			_ai_at = -1
			var next = Ai.take_ai_turn(state)
			if is_same(next, state):
				next = Rules.apply_action(state, "opponent", {"type": "pass"})
			_set_state(next)
	else:
		_ai_at = -1


func close_overlay() -> bool:
	if _overlay.visible and str(_overlay.get_meta("kind", "")) in ["inspect", "rules", "discard"]:
		_close_modal()
		return true
	if state != null and state.pending != null and state.turn == "player":
		var kind := str(state.pending.kind)
		_act({"type": "skip" if kind == "medic" else "cancel"})
		return true
	return false


func _set_state(next) -> void:
	var previous = state
	state = next
	_note_log(previous)
	_note_lives(previous)
	_layout_chrome()
	_sync_cards(true)
	_refresh_chrome()


func _act(action: Dictionary) -> void:
	if state == null:
		return
	var next = Rules.apply_action(state, "player", action)
	if is_same(next, state):
		return
	_set_state(next)


func _on_pass() -> void:
	if state == null:
		return
	if state.phase == "mulligan":
		_act({"type": "confirm-mulligan"})
	else:
		_act({"type": "pass"})


func _your_turn() -> bool:
	return state != null and state.phase == "play" and state.turn == "player" and state.pending == null


func _rem(n: float) -> float:
	return n * 16.0 * (maxf(size.y, 1.0) / 720.0)


func _apply_brush(button: Button) -> void:
	var brush := Art.ui("brush-bar.png")
	button.add_theme_font_override("font", _display)
	button.add_theme_color_override("font_color", Color("f4ecdc"))
	button.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.92))
	button.add_theme_constant_override("outline_size", 4)
	if brush == null:
		return
	var sb := StyleBoxTexture.new()
	sb.texture = brush
	sb.axis_stretch_horizontal = StyleBoxTexture.AXIS_STRETCH_MODE_STRETCH
	sb.axis_stretch_vertical = StyleBoxTexture.AXIS_STRETCH_MODE_STRETCH
	for style_name in ["normal", "hover", "pressed", "focus"]:
		button.add_theme_stylebox_override(style_name, sb)
	var dim := sb.duplicate()
	dim.modulate_color = Color(0.75, 0.75, 0.75, 0.85)
	button.add_theme_stylebox_override("disabled", dim)


func _layout_chrome() -> void:
	if _bg == null:
		return
	var area := size
	_bg.position = Vector2.ZERO
	_bg.size = area
	_shade.position = Vector2.ZERO
	_shade.size = area
	var box := safe if safe.size.x > 20.0 else Rect2(Vector2(4, 4), area - Vector2(8, 8))
	_place_seat(_opp_seat, Vector2(box.position.x + _rem(0.6), box.position.y + _rem(0.55)), true)
	_place_seat(_you_seat, Vector2(box.position.x + _rem(0.55), box.end.y - _rem(4.6)), false)
	var pill_size := int(_rem(0.95))
	for button in [_leader_button, _discard_button, _rules_button, _resign_button]:
		button.add_theme_font_size_override("font_size", pill_size)
		button.add_theme_color_override("font_color", Color("f6efe2"))
	var host: Control = _pill.get_meta("host")
	host.reset_size()
	var pill_box := host.get_combined_minimum_size()
	var max_pill := box.size.x * 0.58
	if pill_box.x > max_pill:
		pill_box.x = max_pill
	host.custom_minimum_size = pill_box
	host.size = pill_box
	host.position = Vector2(box.end.x - pill_box.x - _rem(0.5), box.position.y + _rem(0.55))
	var foe_w := minf(_rem(26.0), box.size.x * 0.48)
	var foe_h := _rem(4.8)
	_foe.position = Vector2(box.position.x + box.size.x * 0.5 - foe_w * 0.5, box.position.y + _rem(1.15))
	_foe.size = Vector2(foe_w, foe_h)
	var pass_size := int(_rem(1.15))
	_pass_button.add_theme_font_size_override("font_size", pass_size)
	var pass_w := _display.get_string_size(_pass_button.text, HORIZONTAL_ALIGNMENT_LEFT, -1, pass_size).x + _rem(2.8)
	_pass_button.size = Vector2(maxf(pass_w, _rem(5.2)), _rem(2.7))
	_pass_button.position = Vector2(box.position.x + _rem(1.05), box.position.y + box.size.y * 0.43 - _pass_button.size.y * 0.5)
	var board_top := box.position.y + _rem(4.15)
	var board_bottom := box.end.y - _rem(10.15)
	var board_left := box.position.x + _rem(1.2)
	var board_right := box.end.x - _rem(0.4)
	var score_w := _rem(4.4)
	_board.position = Vector2(board_left, board_top)
	_board.size = Vector2(maxf(80.0, board_right - board_left - score_w), maxf(120.0, board_bottom - board_top))
	_score_col.position = Vector2(_board.position.x + _board.size.x, board_top)
	_score_col.size = Vector2(score_w, _board.size.y)
	var row_h := _board.size.y / 4.0
	for i in _rows.size():
		var row: Control = _rows[i].control
		row.position = Vector2(0, row_h * i)
		row.size = Vector2(_board.size.x, row_h - _rem(0.2))
		var weather: ColorRect = _rows[i].weather
		weather.position = Vector2.ZERO
		weather.size = row.size
		var particles: CPUParticles2D = _rows[i].particles
		particles.position = row.size * 0.5
		particles.emission_rect_extents = Vector2(row.size.x * 0.45, 8)
		var score: Label = _rows[i].score
		score.position = Vector2(0, row_h * i)
		score.size = Vector2(score_w, row_h * 0.72)
		score.add_theme_font_size_override("font_size", int(_rem(3.0)))
		var note: Label = _rows[i].note
		note.position = Vector2(0, row_h * i + row_h * 0.62)
		note.size = Vector2(score_w, row_h * 0.28)
		note.add_theme_font_size_override("font_size", int(_rem(0.7)))
	var hand_h := _rem(8.9)
	_hand.position = Vector2(box.position.x + _rem(15.0), box.end.y - hand_h - _rem(0.15))
	_hand.size = Vector2(maxf(80.0, box.end.x - _rem(8.6) - _hand.position.x), hand_h)
	_deck.size = Vector2(_rem(4.7), _rem(6.35))
	_deck.position = Vector2(box.end.x - _deck.size.x - _rem(0.55), box.end.y - _deck.size.y - _rem(0.4))
	_deck.rotation_degrees = -7
	_deck.pivot_offset = Vector2(_deck.size.x * 0.7, _deck.size.y * 0.8)
	var offsets := [Vector2(-7, 6), Vector2(0, 2), Vector2(6, -3)]
	for i in 3:
		var slip: Control = _deck.get_child(i)
		slip.position = offsets[i]
		slip.size = _deck.size
		slip.pivot_offset = _deck.size * 0.5
		slip.rotation_degrees = float(slip.get_meta("tilt"))
		if slip.get_child_count() > 0 and slip.get_child(0) is Label:
			slip.get_child(0).add_theme_font_size_override("font_size", int(_rem(1.6)))
	_deck_count.position = Vector2(0, _deck.size.y - _rem(1.7))
	_deck_count.size = Vector2(_deck.size.x, _rem(1.6))
	_deck_count.add_theme_font_size_override("font_size", int(_rem(1.25)))
	_choice.position = Vector2(_hand.position.x, _hand.position.y - _rem(4.6))
	_choice.size = Vector2(_hand.size.x, _rem(4.4))
	_look.add_theme_font_size_override("font_size", int(_rem(0.95)))
	_look.position = Vector2(box.position.x + box.size.x * 0.18, _hand.position.y - _rem(1.3))
	_look.size = Vector2(box.size.x * 0.64, _rem(1.2))
	_flash.position = Vector2(box.position.x + box.size.x * 0.5 - _rem(8.5), box.position.y + _rem(5.6))
	_flash.size = Vector2(_rem(17.0), _rem(6.4))
	var flash_panel: Control = _flash.get_meta("panel")
	flash_panel.position = Vector2.ZERO
	flash_panel.size = _flash.size
	var word: Label = _flash.get_meta("word")
	word.position = Vector2(0, _rem(0.3))
	word.size = Vector2(_flash.size.x, _rem(3.6))
	word.add_theme_font_size_override("font_size", int(_rem(3.5)))
	var who: Label = _flash.get_meta("who")
	who.position = Vector2(0, _rem(4.0))
	who.size = Vector2(_flash.size.x, _rem(1.6))
	who.add_theme_font_size_override("font_size", int(_rem(1.0)))
	_overlay.position = Vector2.ZERO
	_overlay.size = area


func _place_seat(seat: Control, at: Vector2, far: bool) -> void:
	var portrait_s := _rem(3.6)
	seat.position = at
	seat.size = Vector2(_rem(22.0), portrait_s + _rem(0.7))
	var portrait: TextureRect = seat.get_meta("portrait")
	portrait.position = Vector2(_rem(0.35), _rem(0.35))
	portrait.size = Vector2(portrait_s, portrait_s)
	var x := portrait_s + _rem(0.9)
	if far and _round_mark:
		_round_mark.position = Vector2(x, _rem(0.15))
		_round_mark.size = Vector2(_rem(1.8), _rem(1.8))
		_round_mark.add_theme_font_size_override("font_size", int(_rem(1.7)))
		_round_mark.add_theme_color_override("font_color", Color(0.965, 0.937, 0.886, 0.92))
		x += _rem(1.7)
	var name: Label = seat.get_meta("name")
	name.position = Vector2(x, _rem(0.2))
	name.size = Vector2(_rem(9.5), _rem(1.5))
	name.add_theme_font_size_override("font_size", int(_rem(1.35)))
	name.add_theme_constant_override("outline_size", 4)
	name.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.85))
	var title: Label = seat.get_meta("title")
	title.position = Vector2(x, _rem(1.65))
	title.size = Vector2(_rem(10.0), _rem(1.05))
	title.add_theme_font_size_override("font_size", int(_rem(0.85)))
	title.add_theme_color_override("font_color", Color(0.965, 0.937, 0.886, 0.9))
	var lives: Control = seat.get_meta("lives")
	lives.position = Vector2(x, _rem(2.75))
	lives.size = Vector2(_rem(2.4), _rem(1.05))
	var passed: Label = seat.get_meta("pass")
	passed.position = Vector2(x + _rem(2.6), _rem(2.7))
	passed.size = Vector2(_rem(2.6), _rem(1.0))
	passed.add_theme_font_size_override("font_size", int(_rem(0.75)))
	passed.add_theme_color_override("font_color", Color("e8c56a"))
	var total: Label = seat.get_meta("total")
	total.position = Vector2(seat.size.x - _rem(4.6), _rem(0.35))
	total.size = Vector2(_rem(4.2), _rem(3.2))
	total.add_theme_font_size_override("font_size", int(_rem(2.7)))
	total.add_theme_color_override("font_color", Color("f3d48a"))
	total.add_theme_constant_override("outline_size", 5)
	total.add_theme_color_override("font_outline_color", Color(0.08, 0.05, 0.02, 0.9))


func _refresh_chrome() -> void:
	if state == null:
		return
	var you: Dictionary = Catalog.FACTIONS[state.player.faction]
	var foe: Dictionary = Catalog.FACTIONS[state.opponent.faction]
	_you_name.text = str(Catalog.STAGE_SHORT[state.player.faction])
	_you_name.add_theme_color_override("font_color", Art.faction_color(state.player.faction))
	_opp_name.text = str(Catalog.STAGE_SHORT[state.opponent.faction])
	_opp_name.add_theme_color_override("font_color", Art.faction_color(state.opponent.faction))
	_you_title.text = str(Catalog.leader_by_id(state.player.leaderId).name)
	_opp_title.text = str(Catalog.leader_by_id(state.opponent.leaderId).name)
	_round_mark.text = str(state.round)
	var yours := Rules.side_power(state, "player")
	var theirs := Rules.side_power(state, "opponent")
	_set_total(_you_total, yours, yours > theirs)
	_set_total(_opp_total, theirs, theirs > yours)
	_set_lives(_you_lives, int(state.player.lives))
	_set_lives(_opp_lives, int(state.opponent.lives))
	_you_pass.visible = state.phase == "play" and state.player.passed
	_opp_pass.visible = state.phase == "play" and state.opponent.passed
	var you_portrait: TextureRect = _you_seat.get_meta("portrait")
	var opp_portrait: TextureRect = _opp_seat.get_meta("portrait")
	you_portrait.texture = Art.hero_art(state.player.faction)
	opp_portrait.texture = Art.hero_art(state.opponent.faction)
	_leader_button.text = str(Catalog.leader_by_id(state.player.leaderId).name)
	_leader_button.disabled = not Rules.leader_available(state, "player")
	_discard_button.text = "Сброс %s/%s" % [state.player.discard.size(), state.opponent.discard.size()]
	_resign_button.visible = state.phase != "match-end"
	if state.phase == "mulligan":
		_pass_button.text = "В бой"
		_pass_button.disabled = false
	else:
		_pass_button.text = "Пас"
		_pass_button.disabled = not _your_turn()
	_deck_count.text = str(state.player.deck.size()) if state.player.deck.size() > 0 else "пусто"
	for slip_i in 3:
		_deck.get_child(slip_i).visible = state.player.deck.size() > 0
	_fill_foe_fan()
	for entry in _rows:
		var row_name := str(entry.row)
		var side_name := str(entry.side)
		var value := Rules.row_power(state, side_name, row_name)
		var score: Label = entry.score
		var previous := int(score.get_meta("value", value))
		score.text = str(value)
		score.set_meta("value", value)
		if previous != value:
			_pulse(score)
		var note: Label = entry.note
		if state.weather[row_name]:
			note.text = "стужа" if row_name == "field" else "ливень"
		elif state.rows[side_name][row_name].horn:
			note.text = "рог"
			note.add_theme_color_override("font_color", Art.BRASS)
		else:
			note.text = ""
		if state.weather[row_name]:
			note.add_theme_color_override("font_color", Color("d5e4ee"))
		var weather: ColorRect = entry.weather
		var hot := _row_hot(side_name, row_name)
		weather.visible = Catalog.on(state.weather[row_name])
		if weather.material is ShaderMaterial:
			weather.material.set_shader_parameter("rain", 1.0 if row_name == "siege" else 0.0)
		var particles: CPUParticles2D = entry.particles
		particles.emitting = weather.visible
		if row_name == "siege":
			particles.gravity = Vector2(12, 220)
			particles.color = Color(0.65, 0.78, 0.95, 0.55)
		else:
			particles.gravity = Vector2(0, 30)
			particles.color = Color(0.92, 0.96, 1, 0.75)
		var row: Control = entry.control
		row.modulate = Color(1, 1, 1, 1) if not hot else Color(1.08, 1.02, 0.86)
	_fill_choice()
	_fill_overlay()


func _set_total(label: Label, value: int, ahead: bool) -> void:
	var previous := int(label.get_meta("value", value))
	label.text = str(value)
	label.set_meta("value", value)
	label.add_theme_color_override("font_color", Color("ffe7a8") if ahead else Art.GOLD)
	if previous != value:
		_pulse(label)


func _set_lives(node: Control, lives: int) -> void:
	var previous := int(node.get_meta("lit", lives))
	node.set_meta("lit", lives)
	node.queue_redraw()
	if lives < previous:
		var rest := node.position
		var tw := create_tween()
		tw.tween_property(node, "position", rest + Vector2(-3, 0), 0.08)
		tw.tween_property(node, "position", rest + Vector2(3, 0), 0.1)
		tw.tween_property(node, "position", rest, 0.12)


func _pulse(node: CanvasItem) -> void:
	node.scale = Vector2.ONE
	node.pivot_offset = node.size * 0.5 if node is Control else Vector2.ZERO
	var tw := create_tween()
	tw.tween_property(node, "scale", Vector2(1.16, 1.16), 0.16)
	tw.tween_property(node, "scale", Vector2.ONE, 0.28)


func _row_hot(side_name: String, row_name: String) -> bool:
	if state == null or state.turn != "player" or side_name != "player" or state.pending == null:
		return false
	var kind := str(state.pending.kind)
	if kind != "horn" and kind != "leader-horn":
		return false
	return not Catalog.on(state.rows.player[row_name].horn)


func _on_row_input(event: InputEvent, side_name: String, row_name: String) -> void:
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		if _row_hot(side_name, row_name):
			_act({"type": "pick-row", "row": row_name})


func _fill_foe_fan() -> void:
	var count: int = mini(state.opponent.hand.size(), 10)
	while _foe.get_child_count() < count:
		var back := Panel.new()
		var sb := StyleBoxFlat.new()
		sb.bg_color = Color("2a241c")
		sb.border_color = Color("c6a15a")
		sb.set_border_width_all(1)
		sb.set_corner_radius_all(3)
		back.add_theme_stylebox_override("panel", sb)
		back.mouse_filter = Control.MOUSE_FILTER_IGNORE
		_foe.add_child(back)
	while _foe.get_child_count() > count:
		var last := _foe.get_child(_foe.get_child_count() - 1)
		_foe.remove_child(last)
		last.free()
	if count == 0:
		return
	var card_w := _foe.size.y * 0.42
	var card_h := _foe.size.y * 0.72
	var step := card_w * 0.62
	var total := card_w + step * (count - 1)
	var start := (_foe.size.x - total) * 0.5
	for i in count:
		var back: Control = _foe.get_child(i)
		back.size = Vector2(card_w, card_h)
		back.pivot_offset = Vector2(card_w * 0.5, card_h)
		var shift := float(i) - float(count - 1) * 0.5
		back.rotation_degrees = shift * 8.0
		back.position = Vector2(start + step * i, 8)
		back.set_meta("base_y", back.position.y)


func _breathe() -> void:
	if _foe == null or state == null:
		return
	var thinking: bool = state.phase == "play" and state.turn == "opponent"
	var t := Time.get_ticks_msec() / 1000.0
	for i in _foe.get_child_count():
		var back: Control = _foe.get_child(i)
		var base := float(back.get_meta("base_y", back.position.y))
		back.position.y = base + (sin(t * TAU / 1.5 + float(i) * 0.45) * 3.0 if thinking else 0.0)


func _fill_choice() -> void:
	for child in _choice.get_children():
		_choice.remove_child(child)
		if not (child is Panel and _views.values().has(child)):
			child.free()
	_choice.visible = false
	if state == null or state.pending == null or state.turn != "player":
		return
	var pending = state.pending
	var kind := str(pending.kind)
	var cards: Array = []
	var weather: Array = []
	var musters: Array = []
	if kind == "medic" or kind == "leader-revive":
		cards = Rules.revive_options(state, "player")
	elif kind == "leader-edict":
		cards = Rules.revive_options(state, "opponent")
	elif kind == "leader-weather":
		weather = Rules.weather_choices(state, "player")
	elif kind == "leader-muster":
		musters = Rules.muster_choices(state, "player")
	if cards.is_empty() and weather.is_empty() and musters.is_empty() and kind != "horn" and kind != "leader-horn" and kind != "decoy" and kind != "medic":
		return
	_choice.visible = true
	for card in cards:
		var view := _ensure_view(str(card.instanceId))
		view.kind = "choice"
		_attach(view, _choice)
		view.show_card(str(card.defId), int(Catalog.def_of(card.defId).power), "hand", false, true, false)
		view.custom_minimum_size = Vector2(64, 84)
		view.size = Vector2(64, 84)
	for card in weather:
		var view := _ensure_view("weather-%s" % card.defId)
		view.instance_id = str(card.defId)
		view.kind = "weather"
		_attach(view, _choice)
		view.show_card(str(card.defId), 0, "hand", false, true, false)
		view.size = Vector2(64, 84)
	for group in musters:
		var button := _text_button("%s ×%s" % [group.name, group.count])
		_bind_muster(button, str(group.musterId))
		_choice.add_child(button)
	if not (kind == "agile" and str(pending.get("origin", "")) == "discard"):
		var cancel := _text_button("Не возвращать" if kind == "medic" else "Отмена")
		cancel.pressed.connect(func(): _act({"type": "skip" if kind == "medic" else "cancel"}))
		_choice.add_child(cancel)


func _sync_cards(animate: bool) -> void:
	if state == null or _hand == null:
		return
	var previous := {}
	for key in _views.keys():
		previous[key] = _views[key].global_position
	var used := {}
	_layout_zone("hand", _hand_specs(), previous, used, animate)
	_layout_zone("board", _board_specs(), previous, used, animate)
	var stale: Array = []
	for key in _views.keys():
		if not used.has(key) and _views[key].get_parent() != _choice:
			stale.append(key)
	for key in stale:
		var view: Node = _views[key]
		_views.erase(key)
		if is_instance_valid(view):
			view.queue_free()


func _hand_specs() -> Array:
	var cards: Array = state.player.hand
	var count := cards.size()
	var card_h := minf(_rem(8.55), _hand.size.y * 0.96)
	var card_w := card_h * (6.7 / 8.55)
	var specs: Array = []
	if count == 0:
		return specs
	var step := card_w
	if count > 1:
		step = minf(card_w * 0.82, maxf(16.0, (_hand.size.x - card_w) / float(count - 1)))
	var total := card_w + step * float(count - 1)
	var start := maxf(0.0, (_hand.size.x - total) * 0.5)
	for i in count:
		var card = cards[i]
		var shift := float(i) - float(count - 1) * 0.5
		var spread := minf(1.05, 6.5 / maxf(float(count - 1), 1.0))
		var lifted: bool = state.mulligan.has(card.instanceId)
		specs.append({
			"key": str(card.instanceId),
			"instance_id": str(card.instanceId),
			"def_id": str(card.defId),
			"kind": "hand",
			"mode": "hand",
			"power": int(Catalog.def_of(card.defId).power),
			"parent": _hand,
			"position": Vector2(start + step * i, 8.0 if lifted else 22.0),
			"rotation": shift * spread,
			"size": Vector2(card_w, card_h),
			"hot": false,
			"linger": false,
			"lifted": lifted,
			"z": 6 if lifted else i,
			"origin": "deck",
		})
	return specs


func _board_specs() -> Array:
	var specs: Array = []
	for entry in _rows:
		var row: Control = entry.control
		var cards: Array = state.rows[entry.side][entry.row].cards
		var n := cards.size()
		if n == 0:
			continue
		var card_h := minf(_rem(7.15), row.size.y * 0.94)
		var card_w := card_h * (5.55 / 7.15)
		var step := card_w
		if n > 1:
			step = minf(card_w + 8.0, maxf(20.0, (row.size.x - card_w) / float(n - 1)))
		var total := card_w + step * float(n - 1)
		var start := maxf(0.0, (row.size.x - total) * 0.5)
		var y := maxf(2.0, (row.size.y - card_h) * 0.5)
		for i in n:
			var card = cards[i]
			var decoy := false
			if state.pending != null and str(state.pending.kind) == "decoy" and entry.side == "player" and card.owner == "player" and Catalog.is_reviveable(Catalog.def_of(card.defId)):
				decoy = true
			var linger: bool = Catalog.on(card.get("linger", false)) or (state.phase == "round-end" and state.stayed != null and state.stayed.card.instanceId == card.instanceId)
			specs.append({
				"key": str(card.instanceId),
				"instance_id": str(card.instanceId),
				"def_id": str(card.defId),
				"kind": "decoy" if decoy else "board",
				"mode": "board",
				"power": Rules.card_power(state, entry.side, entry.row, card),
				"parent": row,
				"position": Vector2(start + step * i, y),
				"rotation": 0.0,
				"size": Vector2(card_w, card_h),
				"hot": decoy,
				"linger": linger,
				"lifted": false,
				"z": i,
				"origin": "foe" if entry.side == "opponent" else "fade",
			})
	return specs


func _layout_zone(zone: String, specs: Array, previous: Dictionary, used: Dictionary, animate: bool) -> void:
	var stagger := specs.size() >= 4 and zone == "hand"
	for i in specs.size():
		var spec: Dictionary = specs[i]
		var key := str(spec.key)
		used[key] = true
		var view: Panel = _ensure_view(key)
		var born := not previous.has(key)
		var from_global := view.global_position
		if previous.has(key):
			from_global = previous[key]
		var parent: Node = spec.parent
		if view.get_parent() != parent:
			if view.get_parent():
				view.get_parent().remove_child(view)
			parent.add_child(view)
		view.instance_id = str(spec.instance_id)
		view.kind = str(spec.kind)
		view.z_index = int(spec.z)
		view.show_card(str(spec.def_id), int(spec.power), str(spec.mode), spec.linger, spec.hot, spec.lifted)
		view.size = spec.size
		view.custom_minimum_size = spec.size
		view.pivot_offset = Vector2(spec.size.x * 0.5, spec.size.y)
		var target: Vector2 = spec.position
		var rot: float = float(spec.rotation)
		if not animate:
			view.position = target
			view.rotation_degrees = rot
			view.flip = 0.0
			view.modulate.a = 1.0
			continue
		if born:
			if spec.origin == "deck":
				view.global_position = _deck.global_position + _deck.size * 0.2
				view.flip = 180.0
			elif spec.origin == "foe":
				view.global_position = _foe.global_position + _foe.size * 0.5
				view.flip = 180.0
			else:
				view.position = target + Vector2(0, 18)
				view.modulate.a = 0.0
				view.flip = 0.0
		else:
			view.global_position = from_global
		var delay := float(i) * (0.09 if stagger and born else 0.07 if spec.origin == "foe" and born else 0.0)
		var duration := 0.68 if born and (spec.origin == "deck" or spec.origin == "foe") else 0.56
		if not born and absf(from_global.y - view.global_position.y) <= 20.0:
			duration = 0.38
		if view.has_meta("tw") and view.get_meta("tw") is Tween:
			view.get_meta("tw").kill()
		var tw := create_tween()
		view.set_meta("tw", tw)
		tw.tween_interval(delay)
		tw.set_parallel(true)
		tw.tween_property(view, "position", target, duration).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
		tw.tween_property(view, "rotation_degrees", rot, duration).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
		tw.tween_property(view, "flip", 0.0, duration).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
		tw.tween_property(view, "modulate:a", 1.0, minf(0.28, duration))


func _ensure_view(key: String) -> Panel:
	if _views.has(key) and is_instance_valid(_views[key]):
		return _views[key]
	var view: Panel = CardView.new()
	view.activated.connect(_on_card_activated)
	view.inspected.connect(_open_inspect)
	_views[key] = view
	return view


func _attach(view: Node, parent: Node) -> void:
	if view.get_parent() == parent:
		return
	if view.get_parent():
		view.get_parent().remove_child(view)
	parent.add_child(view)


func _bind_muster(button: Button, muster_id: String) -> void:
	button.pressed.connect(func(): _act({"type": "pick-muster", "musterId": muster_id}))


func _bind_discard(view: Panel, def_id: String) -> void:
	view.activated.connect(func(_id, _kind): _open_inspect(def_id))


func _on_card_activated(instance_id: String, kind: String) -> void:
	if state == null:
		return
	if kind == "hand":
		if state.phase == "mulligan":
			_act({"type": "toggle-mulligan", "instanceId": instance_id})
		elif _your_turn():
			_act({"type": "play", "instanceId": instance_id})
	elif kind == "decoy" or kind == "choice":
		_act({"type": "pick-card", "instanceId": instance_id})
	elif kind == "weather":
		_act({"type": "pick-weather", "defId": instance_id})


func _clear_views() -> void:
	for key in _views.keys():
		var view: Node = _views[key]
		if is_instance_valid(view):
			view.queue_free()
	_views.clear()


func _note_log(previous) -> void:
	if state == null:
		return
	var head = state.log[0] if state.log.size() > 0 else null
	if not _log_ready:
		_log_head = head
		_log_ready = true
		return
	if head == _log_head:
		return
	var previous_head = _log_head
	var cut := -1
	if previous_head != null:
		cut = state.log.find(previous_head)
	var added: Array = state.log if cut < 0 else state.log.slice(0, cut)
	_log_head = head
	for entry in added:
		var line := str(entry)
		if line.find("пасует") >= 0 and not line.begins_with("Вы"):
			_show_pass(line.replace(" пасует.", "").replace(" пасует", ""))


func _note_lives(previous) -> void:
	if previous == null or state == null:
		return


func _show_pass(who: String) -> void:
	var label: Label = _flash.get_meta("who")
	label.text = who
	_flash.visible = true
	_flash.modulate.a = 0.0
	_flash.scale = Vector2(0.86, 0.86)
	_flash.pivot_offset = _flash.size * 0.5
	if _flash_tween:
		_flash_tween.kill()
	_flash_tween = create_tween()
	_flash_tween.tween_property(_flash, "modulate:a", 1.0, 0.18)
	_flash_tween.parallel().tween_property(_flash, "scale", Vector2(1.04, 1.04), 0.18)
	_flash_tween.tween_property(_flash, "scale", Vector2.ONE, 0.16)
	_flash_tween.tween_interval(1.5)
	_flash_tween.tween_property(_flash, "modulate:a", 0.0, 0.4)
	_flash_tween.tween_callback(func(): _flash.visible = false)


func _open_inspect(def_id: String) -> void:
	_open_modal("inspect", def_id)


func _open_modal(kind: String, extra := "") -> void:
	_overlay.set_meta("kind", kind)
	_overlay.set_meta("extra", extra)
	_overlay.modulate = Color.WHITE
	_overlay.visible = true
	_panel.modulate = Color.WHITE
	_panel.scale = Vector2.ONE
	_fill_overlay()
	_present_panel()


func _present_panel() -> void:
	_panel.modulate = Color.WHITE
	_panel.pivot_offset = _panel.size * 0.5
	_panel.scale = Vector2(0.96, 0.96)
	var tw := create_tween()
	tw.tween_property(_panel, "scale", Vector2.ONE, 0.28).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)


func _close_modal() -> void:
	_overlay.visible = false
	_overlay.set_meta("kind", "")
	_look.text = ""


func _on_overlay_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed:
		var kind := str(_overlay.get_meta("kind", ""))
		if kind in ["inspect", "rules", "discard"]:
			if not _panel.get_global_rect().has_point(event.global_position):
				_close_modal()


func _fill_overlay() -> void:
	if state == null or _panel == null:
		return
	var kind := ""
	if state.phase == "choose-starter":
		kind = "starter"
	elif state.phase == "round-end" or state.phase == "match-end":
		kind = "round"
	if _overlay.visible:
		kind = str(_overlay.get_meta("kind", kind))
	if kind == "":
		_overlay.visible = false
		return
	if kind in ["round", "starter"]:
		_overlay.visible = true
		_overlay.modulate = Color.WHITE
		_overlay.set_meta("kind", kind)
	var old_children := _panel.get_children()
	for child in old_children:
		if child.get_meta("chrome", false):
			continue
		_panel.remove_child(child)
		child.free()
	_panel.modulate = Color.WHITE
	_panel.scale = Vector2.ONE
	_panel.position = Vector2(size.x * 0.5 - _rem(14), size.y * 0.5 - _rem(7))
	_panel.size = Vector2(_rem(28), _rem(14))
	for child in _panel.get_children():
		if child.get_meta("chrome", false):
			child.position = Vector2.ZERO
			child.size = _panel.size
	if kind == "inspect":
		_fill_inspect(str(_overlay.get_meta("extra", "")))
	elif kind == "rules":
		_fill_rules()
	elif kind == "discard":
		_fill_discard()
	elif kind == "starter":
		_fill_starter()
	elif kind == "round":
		_fill_round()
	for child in _panel.get_children():
		if child.get_meta("chrome", false):
			child.position = Vector2.ZERO
			child.size = _panel.size


func _fill_inspect(def_id: String) -> void:
	var card := Catalog.def_of(def_id)
	if card.is_empty():
		return
	var card_w := _rem(11.5)
	var card_h := _rem(16.5)
	_panel.size = Vector2(minf(_rem(40.0), size.x * 0.94), card_h + _rem(1.8))
	_panel.position = (size - _panel.size) * 0.5
	var view: Panel = CardView.new()
	view.show_card(def_id, int(card.power), "focus")
	view.position = Vector2(_rem(0.9), _rem(0.9))
	view.size = Vector2(card_w, card_h)
	view.z_index = 1
	view.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_panel.add_child(view)
	var faction := "Нейтральная" if card.faction == "neutral" else str(Catalog.FACTIONS[card.faction].name)
	var row := "Особая карта" if card.row == "special" else str(Catalog.ROW_NAME[card.row])
	var copy := _body_label("%s\nСила %s\n%s · %s\n%s\n%s\n%s" % [
		card.name,
		"—" if int(card.power) == 0 else str(card.power),
		faction,
		row,
		" · ".join(Catalog.tags(card)),
		card.flavor,
		Catalog.describe(card),
	])
	copy.position = Vector2(card_w + _rem(1.6), _rem(0.8))
	copy.size = Vector2(_panel.size.x - card_w - _rem(2.4), _panel.size.y - _rem(1.6))
	copy.add_theme_font_size_override("font_size", int(_rem(1.05)))
	copy.add_theme_color_override("font_color", Color("f6efe2"))
	copy.z_index = 1
	_panel.add_child(copy)
	_look.text = "%s. %s" % [card.name, card.flavor]


func _fill_rules() -> void:
	_panel.size = Vector2(minf(640, size.x * 0.72), minf(size.y * 0.78, 520))
	_panel.position = (size - _panel.size) * 0.5
	var scroll := ScrollContainer.new()
	scroll.position = Vector2(8, 8)
	scroll.size = _panel.size - Vector2(16, 16)
	_panel.add_child(scroll)
	var box := VBoxContainer.new()
	box.custom_minimum_size = Vector2(scroll.size.x - 24, 0)
	scroll.add_child(box)
	var title := _title_label("Как держать знамя")
	box.add_child(title)
	box.add_child(_body_label("Коротко о дуэли, без строевого устава."))
	for rule in Catalog.RULES:
		box.add_child(_title_label(str(rule.title)))
		box.add_child(_body_label(str(rule.body)))
	box.add_child(_title_label("Четыре знамени"))
	for id in Catalog.FACTION_IDS:
		var side: Dictionary = Catalog.FACTIONS[id]
		box.add_child(_body_label("%s. %s" % [side.name, side.passive]))


func _fill_discard() -> void:
	_panel.size = Vector2(minf(860, size.x * 0.9), minf(size.y * 0.78, 460))
	_panel.position = (size - _panel.size) * 0.5
	var title := _title_label("Сброс")
	title.position = Vector2(16, 8)
	_panel.add_child(title)
	var hint := _body_label("Сыгранные карты. Лекарь и эдикт берут отсюда.")
	hint.position = Vector2(16, 42)
	hint.size = Vector2(_panel.size.x - 32, 24)
	_panel.add_child(hint)
	_pile("Ваш", state.player.discard, 16)
	_pile(str(Catalog.FACTIONS[state.opponent.faction].name), state.opponent.discard, _panel.size.x * 0.5)


func _pile(title: String, cards: Array, x: float) -> void:
	var label := _title_label(title)
	label.position = Vector2(x, 72)
	_panel.add_child(label)
	if cards.is_empty():
		var empty := _body_label("Пока пусто.")
		empty.position = Vector2(x, 108)
		_panel.add_child(empty)
		return
	for i in cards.size():
		var card = cards[i]
		var view: Panel = CardView.new()
		view.def_id = str(card.defId)
		view.show_card(str(card.defId), int(Catalog.def_of(card.defId).power), "board")
		view.position = Vector2(x + float(i % 5) * 62, 110 + float(int(i / 5)) * 84)
		view.size = Vector2(56, 74)
		view.inspected.connect(_open_inspect)
		_bind_discard(view, str(card.defId))
		_panel.add_child(view)


func _fill_starter() -> void:
	_panel.size = Vector2(minf(_rem(28.0), size.x * 0.92), _rem(13.2))
	_panel.position = (size - _panel.size) * 0.5
	var title := _title_label("Кто открывает раунд?")
	title.add_theme_font_size_override("font_size", int(_rem(2.25)))
	title.position = Vector2(_rem(1.1), _rem(1.15))
	title.size = Vector2(_panel.size.x - _rem(2.2), _rem(2.6))
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.z_index = 2
	_panel.add_child(title)
	var body := _body_label("Лесной Союз ходит первым только если сам так решил. Вторым обычно спокойнее.")
	body.position = Vector2(_rem(1.6), _rem(4.0))
	body.size = Vector2(_panel.size.x - _rem(3.2), _rem(2.6))
	body.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	body.z_index = 2
	_panel.add_child(body)
	var mine := _solid_button("Я")
	mine.size = Vector2(_rem(7.2), _rem(2.7))
	mine.position = Vector2(_panel.size.x * 0.5 - _rem(8.0), _rem(8.2))
	mine.z_index = 2
	mine.pressed.connect(func(): _act({"type": "choose-starter", "starter": "player"}))
	_panel.add_child(mine)
	var foe := _outline_button("Соперник")
	foe.size = Vector2(_rem(8.4), _rem(2.7))
	foe.position = Vector2(_panel.size.x * 0.5 + _rem(0.3), _rem(8.2))
	foe.z_index = 2
	foe.pressed.connect(func(): _act({"type": "choose-starter", "starter": "opponent"}))
	_panel.add_child(foe)


func _fill_round() -> void:
	_panel.size = Vector2(minf(_rem(28.0), size.x * 0.92), _rem(14.5))
	_panel.position = (size - _panel.size) * 0.5
	var copy := _result_copy()
	var title := _title_label(copy.title)
	title.position = Vector2(_rem(1.1), _rem(1.0))
	title.size = Vector2(_panel.size.x - _rem(2.2), _rem(3.0))
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size", int(_rem(2.6)))
	title.z_index = 2
	_panel.add_child(title)
	if state.recap.size() > 0:
		var last = state.recap.back()
		var score := _title_label("%s : %s" % [last.player, last.opponent])
		score.position = Vector2(_rem(1.1), _rem(4.2))
		score.size = Vector2(_panel.size.x - _rem(2.2), _rem(2.4))
		score.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		score.z_index = 2
		_panel.add_child(score)
	var detail := _body_label(copy.detail)
	detail.position = Vector2(_rem(1.6), _rem(6.8))
	detail.size = Vector2(_panel.size.x - _rem(3.2), _rem(2.4))
	detail.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	detail.z_index = 2
	_panel.add_child(detail)
	if state.phase == "round-end":
		var button := _solid_button("Дальше")
		button.size = Vector2(_rem(8.0), _rem(2.7))
		button.position = Vector2(_panel.size.x * 0.5 - _rem(4.0), _rem(10.0))
		button.z_index = 2
		button.pressed.connect(func(): _act({"type": "continue"}))
		_panel.add_child(button)
	else:
		var again := _solid_button("Ещё партия")
		again.size = Vector2(_rem(9.0), _rem(2.7))
		again.position = Vector2(_panel.size.x * 0.5 - _rem(9.6), _rem(10.0))
		again.z_index = 2
		again.pressed.connect(func(): rematch_requested.emit())
		_panel.add_child(again)
		var other := _outline_button("Другое знамя")
		other.size = Vector2(_rem(9.2), _rem(2.7))
		other.position = Vector2(_panel.size.x * 0.5 + _rem(0.4), _rem(10.0))
		other.z_index = 2
		other.pressed.connect(func(): exited.emit())
		_panel.add_child(other)


func _result_copy() -> Dictionary:
	if state.matchWinner == "player":
		return {"title": "Знамёна ваши", "detail": "Соперник потерял оба знамени."}
	if state.matchWinner == "opponent":
		return {"title": "Знамя пало", "detail": "Два потерянных раунда, и стол остаётся за соперником."}
	if state.matchWinner == "tie":
		return {"title": "Оба знамени пали", "detail": "Ничья погасила последние жизни."}
	if state.recap.is_empty():
		return {"title": "Раунд закрыт", "detail": ""}
	var last = state.recap.back()
	if last.winner == "tie":
		return {"title": "Ничья на поле", "detail": "Гаснет по знамени с каждой стороны."}
	if int(last.player) == int(last.opponent):
		return {
			"title": "Ничья ваша" if last.winner == "player" else "Ничью забрали",
			"detail": "Чёрная Корона решает равный счёт.",
		}
	if last.winner == "player":
		return {
			"title": "Раунд ваш",
			"detail": "Дальше выберете, кто откроет следующий раунд." if state.player.faction == "forest" else "Следующий раунд вы начнёте первыми.",
		}
	return {
		"title": "Раунд за соперником",
		"detail": "Вы всё равно выберете, кто откроет следующий." if state.player.faction == "forest" else "Следующий раунд откроет соперник.",
	}


func _title_label(text: String) -> Label:
	var label := Label.new()
	label.text = text
	label.add_theme_font_override("font", _display)
	label.add_theme_font_size_override("font_size", int(_rem(1.8)))
	label.add_theme_color_override("font_color", Color("f6efe2"))
	label.add_theme_constant_override("outline_size", 3)
	label.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.55))
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.z_index = 2
	return label


func _body_label(text: String) -> Label:
	var label := Label.new()
	label.text = text
	label.add_theme_font_override("font", _sans)
	label.add_theme_font_size_override("font_size", int(_rem(1.05)))
	label.add_theme_color_override("font_color", Color("f3e6c8"))
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.z_index = 2
	return label


func _solid_button(text: String) -> Button:
	var button := Button.new()
	button.text = text
	button.focus_mode = Control.FOCUS_NONE
	button.custom_minimum_size = Vector2(_rem(6.5), _rem(2.7))
	button.size = button.custom_minimum_size
	button.add_theme_font_size_override("font_size", int(_rem(1.2)))
	_apply_brush(button)
	return button


func _outline_button(text: String) -> Button:
	var button := Button.new()
	button.text = text
	button.focus_mode = Control.FOCUS_NONE
	button.custom_minimum_size = Vector2(_rem(7.5), _rem(2.7))
	button.size = button.custom_minimum_size
	button.add_theme_font_override("font", _display)
	button.add_theme_font_size_override("font_size", int(_rem(1.15)))
	button.add_theme_color_override("font_color", Color("f6efe2"))
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.12, 0.09, 0.06, 0.35)
	sb.border_color = Color("e8c56a")
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(3)
	sb.content_margin_left = _rem(0.8)
	sb.content_margin_right = _rem(0.8)
	for style_name in ["normal", "hover", "pressed", "focus"]:
		button.add_theme_stylebox_override(style_name, sb)
	return button


func _notification(what: int) -> void:
	if what == NOTIFICATION_RESIZED:
		_layout_chrome()
		if state != null:
			_sync_cards(false)
