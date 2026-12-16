extends Control

const Catalog = preload("res://scripts/engine/catalog.gd")
const Art = preload("res://scripts/game/theme.gd")

signal start_pressed(faction: String, leader_id: String)
signal rules_pressed

var faction := "north"
var leader_id := "north-banner"
var safe := Rect2()

var _scene: TextureRect
var _hero: TextureRect
var _shade: ColorRect
var _brand: Label
var _rules: Button
var _quote: Label
var _title: Label
var _passive: Label
var _leaders: VBoxContainer
var _war: Button
var _faction_buttons: Array = []
var _diamonds: Array = []
var _display: Font
var _italic: Font
var _sans: Font
var _scene_tween: Tween
var _hero_tween: Tween
var _intro_pending := false


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_display = Art.display(500, 1)
	_italic = Art.display_italic()
	_sans = Art.sans(500)
	_scene = TextureRect.new()
	_scene.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_scene.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_scene.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	add_child(_scene)
	_hero = TextureRect.new()
	_hero.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_hero.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_hero.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	add_child(_hero)
	_shade = ColorRect.new()
	_shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_shade.color = Color(0, 0, 0, 0)
	var shade_mat := ShaderMaterial.new()
	shade_mat.shader = load("res://shaders/shade.gdshader")
	_shade.material = shade_mat
	add_child(_shade)
	_brand = _make_label(_display, 22, Art.IVORY)
	_brand.text = "ЗНАМЁНА"
	add_child(_brand)
	_rules = Button.new()
	_rules.text = "Как играть"
	_rules.flat = true
	_rules.focus_mode = Control.FOCUS_NONE
	_style_text_button(_rules, _sans, 16)
	_rules.pressed.connect(func(): rules_pressed.emit())
	add_child(_rules)
	_quote = _make_label(_italic, 26, Art.IVORY)
	add_child(_quote)
	_title = _make_label(_display, 72, Art.IVORY)
	_title.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	add_child(_title)
	_passive = _make_label(_sans, 18, Color(0.957, 0.937, 0.902, 0.82))
	_passive.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	add_child(_passive)
	_leaders = VBoxContainer.new()
	_leaders.add_theme_constant_override("separation", 8)
	_leaders.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_leaders)
	_war = Button.new()
	_war.text = "К бою"
	_war.focus_mode = Control.FOCUS_NONE
	_war.add_theme_font_override("font", _display)
	_war.add_theme_font_size_override("font_size", 28)
	_war.add_theme_color_override("font_color", Color("f4ecdc"))
	_war.add_theme_color_override("font_hover_color", Color.WHITE)
	var brush := Art.ui("brush-bar.png")
	if brush:
		var sb := StyleBoxTexture.new()
		sb.texture = brush
		for style_name in ["normal", "hover", "pressed", "focus"]:
			_war.add_theme_stylebox_override(style_name, sb)
	_war.pressed.connect(func(): start_pressed.emit(faction, leader_id))
	add_child(_war)
	for id in Catalog.FACTION_IDS:
		var button := Button.new()
		button.text = str(Catalog.STAGE_SHORT[id])
		button.flat = true
		button.focus_mode = Control.FOCUS_NONE
		button.alignment = HORIZONTAL_ALIGNMENT_RIGHT
		_style_text_button(button, _display, 22)
		_bind_faction(button, str(id))
		add_child(button)
		var diamond := ColorRect.new()
		diamond.color = Art.IVORY
		diamond.mouse_filter = Control.MOUSE_FILTER_IGNORE
		diamond.size = Vector2(7, 7)
		diamond.pivot_offset = Vector2(3.5, 3.5)
		diamond.rotation_degrees = 45
		add_child(diamond)
		_faction_buttons.append(button)
		_diamonds.append(diamond)
	_select_faction("north", true)


func _make_label(font: Font, size: int, color: Color) -> Label:
	var label := Label.new()
	label.add_theme_font_override("font", font)
	label.add_theme_font_size_override("font_size", size)
	label.add_theme_color_override("font_color", color)
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return label


func _style_text_button(button: Button, font: Font, size: int) -> void:
	button.add_theme_font_override("font", font)
	button.add_theme_font_size_override("font_size", size)
	button.add_theme_color_override("font_color", Color(0.957, 0.937, 0.902, 0.48))
	button.add_theme_color_override("font_hover_color", Art.IVORY)
	button.add_theme_color_override("font_pressed_color", Art.IVORY)
	var empty := StyleBoxEmpty.new()
	for style_name in ["normal", "hover", "pressed", "focus"]:
		button.add_theme_stylebox_override(style_name, empty)


func apply_safe(rect: Rect2) -> void:
	safe = rect
	_layout()


func _select_faction(id: String, animate := true) -> void:
	faction = id
	leader_id = str(Catalog.leaders_of(id)[0].id)
	if animate:
		_intro_pending = true
	_fill_copy()
	_layout()


func _fill_copy() -> void:
	var side: Dictionary = Catalog.FACTIONS[faction]
	_quote.text = "«%s»" % side.epithet
	_title.text = side.name
	_passive.text = side.passive
	_scene.texture = Art.scene_art(faction)
	_hero.texture = Art.hero_art(faction)
	for child in _leaders.get_children():
		_leaders.remove_child(child)
		child.free()
	for leader in Catalog.leaders_of(faction):
		var button := Button.new()
		button.focus_mode = Control.FOCUS_NONE
		button.alignment = HORIZONTAL_ALIGNMENT_LEFT
		button.text = "%s\n%s" % [leader.name, leader.text]
		button.add_theme_font_override("font", _display)
		button.add_theme_font_size_override("font_size", 22)
		button.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		var on: bool = leader.id == leader_id
		var sb := StyleBoxFlat.new()
		sb.bg_color = Color(0, 0, 0, 0)
		sb.border_color = Art.IVORY if on else Color(1, 1, 1, 0.28)
		sb.border_width_left = 2 if on else 1
		sb.content_margin_left = 12
		sb.content_margin_top = 2
		sb.content_margin_bottom = 2
		sb.content_margin_right = 4
		for style_name in ["normal", "hover", "pressed", "focus"]:
			button.add_theme_stylebox_override(style_name, sb)
		button.add_theme_color_override("font_color", Art.IVORY if on else Color(0.957, 0.937, 0.902, 0.62))
		_bind_leader(button, str(leader.id))
		_leaders.add_child(button)
	for i in Catalog.FACTION_IDS.size():
		var on := str(Catalog.FACTION_IDS[i]) == faction
		var button: Button = _faction_buttons[i]
		button.add_theme_color_override("font_color", Art.IVORY if on else Color(0.957, 0.937, 0.902, 0.48))
		_diamonds[i].visible = on


func _layout() -> void:
	if _scene == null:
		return
	var area := size
	if area.x < 10.0 or area.y < 10.0:
		return
	var inset := safe if safe.size.x > 10.0 else Rect2(Vector2.ZERO, area)
	var u := maxf(area.y / 720.0, 0.85)
	_scene.position = Vector2.ZERO
	_scene.size = area
	_shade.position = Vector2.ZERO
	_shade.size = area
	var hero_box := Rect2(0, 0, area.x * 0.46, area.y)
	_hero.position = hero_box.position
	_hero.size = hero_box.size
	_brand.add_theme_font_size_override("font_size", int(17 * u))
	_brand.position = Vector2(inset.position.x + 18, inset.position.y + 12)
	_brand.size = Vector2(280, 36 * u)
	_rules.add_theme_font_size_override("font_size", int(16 * u))
	_rules.position = Vector2(inset.end.x - 150, inset.position.y + 12)
	_rules.size = Vector2(136, 36 * u)
	var copy_x := maxf(area.x * 0.46, inset.position.x + 16)
	var copy_w := minf(area.x * 0.38, inset.end.x - copy_x - 120)
	copy_w = maxf(copy_w, 220)
	_quote.add_theme_font_size_override("font_size", int(20 * u))
	_title.add_theme_font_size_override("font_size", int(minf(area.x * 0.054, 77.0 * u)))
	_passive.add_theme_font_size_override("font_size", int(16 * u))
	_quote.position = Vector2(copy_x, 0)
	_quote.size = Vector2(copy_w, 36 * u)
	_title.position = Vector2(copy_x, 0)
	_title.size = Vector2(copy_w, 150 * u)
	_passive.position = Vector2(copy_x, 0)
	_passive.size = Vector2(copy_w, 72 * u)
	_leaders.position = Vector2(copy_x, 0)
	_leaders.size = Vector2(copy_w, 160 * u)
	var text_w := _display.get_string_size("К бою", HORIZONTAL_ALIGNMENT_LEFT, -1, int(18 * u)).x
	_war.custom_minimum_size = Vector2(text_w + 36 * u, 43 * u)
	_war.size = _war.custom_minimum_size
	_war.add_theme_font_size_override("font_size", int(18 * u))
	_war.add_theme_color_override("font_color", Color("f4ecdc"))
	_war.add_theme_constant_override("outline_size", 3)
	_war.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.85))
	var block_h := _quote.size.y + _title.get_minimum_size().y + 8 + _passive.size.y + 16 + _leaders.size.y + 16 + _war.size.y
	var y := area.y * 0.46 - block_h * 0.15
	y = clampf(y, inset.position.y + 56, inset.end.y - block_h - 12)
	_quote.position.y = y
	y += _quote.size.y + 4
	_title.position.y = y
	var title_h := maxf(64 * u, _title.get_minimum_size().y)
	_title.size.y = title_h
	y += title_h + 8
	_passive.position.y = y
	y += _passive.size.y + 14
	_leaders.position.y = y
	y += _leaders.size.y + 16
	_war.position = Vector2(copy_x, y)
	if _intro_pending:
		_intro_pending = false
		_play_intro()
	var list_x := inset.end.x - 18
	var list_top := area.y * 0.5 - 90 * u
	for i in _faction_buttons.size():
		var button: Button = _faction_buttons[i]
		button.add_theme_font_size_override("font_size", int(17 * u))
		var bw := 140.0 * u
		var bh := 36.0 * u
		button.position = Vector2(list_x - bw, list_top + i * 46 * u)
		button.size = Vector2(bw, bh)
		var diamond: ColorRect = _diamonds[i]
		diamond.position = button.position + Vector2(-16, bh * 0.5 - 3)
		diamond.visible = str(Catalog.FACTION_IDS[i]) == faction


func _play_intro() -> void:
	if _scene_tween:
		_scene_tween.kill()
	if _hero_tween:
		_hero_tween.kill()
	_scene.modulate.a = 0.0
	_scene.scale = Vector2(1.045, 1.045)
	_scene.pivot_offset = _scene.size * 0.5
	_scene_tween = create_tween()
	_scene_tween.set_parallel(true)
	_scene_tween.tween_property(_scene, "modulate:a", 1.0, 0.68).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_OUT)
	_scene_tween.tween_property(_scene, "scale", Vector2.ONE, 0.68).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_OUT)
	var rest := _hero.position
	_hero.modulate.a = 0.0
	_hero.position = rest + Vector2(0, _hero.size.y * 0.07)
	_hero_tween = create_tween()
	_hero_tween.tween_interval(0.46)
	_hero_tween.set_parallel(true)
	_hero_tween.tween_property(_hero, "modulate:a", 1.0, 0.86).set_trans(Tween.TRANS_QUART).set_ease(Tween.EASE_OUT)
	_hero_tween.tween_property(_hero, "position", rest, 0.86).set_trans(Tween.TRANS_QUART).set_ease(Tween.EASE_OUT)


func _bind_faction(button: Button, faction_id: String) -> void:
	button.pressed.connect(func(): _select_faction(faction_id))


func _bind_leader(button: Button, picked: String) -> void:
	button.pressed.connect(func():
		leader_id = picked
		_fill_copy()
		_layout()
	)


func _notification(what: int) -> void:
	if what == NOTIFICATION_RESIZED:
		_layout()
