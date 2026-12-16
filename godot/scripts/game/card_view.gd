extends Panel

const Catalog = preload("res://scripts/engine/catalog.gd")
const Art = preload("res://scripts/game/theme.gd")

signal activated(instance_id: String, kind: String)
signal inspected(def_id: String)

var instance_id := ""
var kind := "hand"
var def_id := ""
var mode := "board"

var _front: Control
var _back: Control
var _spinner: Control
var _art: TextureRect
var _rank_bg: ColorRect
var _rank: Label
var _pip_bg: ColorRect
var _pip: Label
var _tag: Label
var _linger: Label
var _timer: Timer
var _pressing := false
var _held := false
var _down_at := 0
var _origin := Vector2.ZERO
var _pending_show = null


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_STOP
	clip_contents = false
	var frame := StyleBoxFlat.new()
	frame.bg_color = Color("070707")
	frame.border_color = Color("070707")
	frame.set_border_width_all(2)
	frame.set_corner_radius_all(3)
	add_theme_stylebox_override("panel", frame)
	_spinner = Control.new()
	_spinner.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_spinner.set_anchors_preset(Control.PRESET_FULL_RECT)
	_spinner.clip_contents = true
	add_child(_spinner)
	_front = Control.new()
	_front.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_front.set_anchors_preset(Control.PRESET_FULL_RECT)
	_spinner.add_child(_front)
	_art = TextureRect.new()
	_art.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_art.set_anchors_preset(Control.PRESET_FULL_RECT)
	_front.add_child(_art)
	_rank_bg = ColorRect.new()
	_rank_bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_front.add_child(_rank_bg)
	_rank = _label(Art.card_font(700), Color("111111"))
	_front.add_child(_rank)
	_pip_bg = ColorRect.new()
	_pip_bg.color = Color("0c0c0c")
	_pip_bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_front.add_child(_pip_bg)
	_pip = _label(Art.card_font(700), Color("f4efe6"))
	_front.add_child(_pip)
	_tag = _label(Art.card_font(600), Color("f7f7f7"))
	_tag.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	_front.add_child(_tag)
	_linger = _label(Art.card_font(600), Color("f4efe6"))
	_linger.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_front.add_child(_linger)
	_back = _make_back()
	_back.visible = false
	_spinner.add_child(_back)
	_timer = Timer.new()
	_timer.one_shot = true
	_timer.timeout.connect(_on_hold_timeout)
	add_child(_timer)
	if _pending_show != null:
		var pending = _pending_show
		_pending_show = null
		show_card(pending[0], pending[1], pending[2], pending[3], pending[4], pending[5])


func _label(font: Font, color: Color) -> Label:
	var label := Label.new()
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	label.add_theme_font_override("font", font)
	label.add_theme_color_override("font_color", color)
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	return label


func _make_back() -> Control:
	var back := ColorRect.new()
	back.color = Color("14110e")
	back.mouse_filter = Control.MOUSE_FILTER_IGNORE
	back.set_anchors_preset(Control.PRESET_FULL_RECT)
	var rim := ColorRect.new()
	rim.color = Color("a68449")
	rim.mouse_filter = Control.MOUSE_FILTER_IGNORE
	rim.set_anchors_preset(Control.PRESET_FULL_RECT)
	rim.offset_left = 1
	rim.offset_top = 1
	rim.offset_right = -1
	rim.offset_bottom = -1
	rim.color = Color("3a3126")
	back.add_child(rim)
	var mark := Label.new()
	mark.text = "◆"
	mark.add_theme_font_override("font", Art.display(600))
	mark.add_theme_color_override("font_color", Color("e8c56a"))
	mark.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	mark.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	mark.set_anchors_preset(Control.PRESET_FULL_RECT)
	mark.mouse_filter = Control.MOUSE_FILTER_IGNORE
	back.add_child(mark)
	return back


var flip := 0.0:
	set(value):
		flip = value
		if _spinner == null:
			return
		var shown := fposmod(value, 360.0)
		_spinner.scale.x = maxf(0.04, absf(cos(deg_to_rad(shown))))
		var show_back := shown > 90.0 and shown < 270.0
		if _front:
			_front.visible = not show_back
		if _back:
			_back.visible = show_back


func show_card(next_def: String, power: int, next_mode: String, linger := false, hot := false, lifted := false) -> void:
	if _art == null:
		_pending_show = [next_def, power, next_mode, linger, hot, lifted]
		def_id = next_def
		mode = next_mode
		return
	def_id = next_def
	mode = next_mode
	var card: Dictionary = Catalog.def_of(next_def)
	var shown := power
	var mark := "–" if shown == 0 else str(shown)
	var line := Art.line_color(str(card.faction))
	_art.texture = Art.card_art(str(card.faction), str(card.mark))
	_rank_bg.color = line
	_rank.text = mark
	_pip.text = mark
	_pip.add_theme_color_override("font_color", line)
	var tags: Array = Catalog.tags(card)
	_tag.text = str(tags[0]) if tags.size() > 0 and mode != "board" else ""
	_linger.text = "остался" if linger else ""
	var frame := get_theme_stylebox("panel") as StyleBoxFlat
	if frame:
		frame.border_color = Color("e8c56a") if hot else Color("070707")
		frame.set_border_width_all(3 if hot else 2)
	modulate = Color(1, 1, 1, 1)
	set_meta("lifted", lifted)
	_layout_bits()


func _notification(what: int) -> void:
	if what == NOTIFICATION_RESIZED:
		if _spinner:
			_spinner.pivot_offset = size * 0.5
		_layout_bits()


func _layout_bits() -> void:
	if _rank_bg == null:
		return
	var w := size.x
	var h := size.y
	var rw := maxf(16.0, w * (0.26 if mode == "board" else 0.30))
	var rh := maxf(14.0, h * (0.15 if mode == "board" else 0.16))
	_rank_bg.position = Vector2.ZERO
	_rank_bg.size = Vector2(rw, rh)
	_rank.position = Vector2.ZERO
	_rank.size = Vector2(rw, rh)
	_rank.add_theme_font_size_override("font_size", maxi(10, int(rh * 0.72)))
	var pw := maxf(14.0, w * (0.20 if mode == "board" else 0.22))
	_pip_bg.position = Vector2(w - pw - 2.0, h - pw - 2.0)
	_pip_bg.size = Vector2(pw, pw)
	_pip.position = _pip_bg.position
	_pip.size = _pip_bg.size
	_pip.add_theme_font_size_override("font_size", maxi(9, int(pw * 0.62)))
	_tag.position = Vector2(4, h - rh - 2)
	_tag.size = Vector2(w * 0.55, rh)
	_tag.add_theme_font_size_override("font_size", maxi(8, int(rh * 0.42)))
	_linger.position = Vector2(w * 0.35, h - pw - rh)
	_linger.size = Vector2(w * 0.42, rh * 0.8)
	_linger.add_theme_font_size_override("font_size", maxi(8, int(rh * 0.4)))


func _gui_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		if event.pressed:
			_pressing = true
			_held = false
			_down_at = Time.get_ticks_msec()
			_origin = event.position
			modulate = Color(0.84, 0.84, 0.84)
			_timer.start(0.28)
		else:
			modulate = Color.WHITE
			_timer.stop()
			var elapsed := Time.get_ticks_msec() - _down_at
			var was_held := _held
			_pressing = false
			_held = false
			if was_held or elapsed > 240:
				accept_event()
				return
			activated.emit(instance_id, kind)
			accept_event()
	elif event is InputEventMouseMotion and _pressing:
		if event.position.distance_to(_origin) > 12.0:
			_timer.stop()


func _on_hold_timeout() -> void:
	if not _pressing:
		return
	_held = true
	inspected.emit(def_id)
