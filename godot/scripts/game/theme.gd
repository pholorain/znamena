extends RefCounted

const Rules = preload("res://scripts/engine/engine.gd")
const Catalog = preload("res://scripts/engine/catalog.gd")

const IVORY := Color("f4efe6")
const DIM := Color(0.957, 0.937, 0.902, 0.62)
const GOLD := Color("f0d48a")
const BRASS := Color("e8c56a")
const INK := Color("07080a")


static func texture_at(path: String) -> Texture2D:
	if ResourceLoader.exists(path) or FileAccess.file_exists(path):
		var res = load(path)
		if res is Texture2D:
			return res
	return null


static func art(name: String) -> Texture2D:
	return texture_at("res://assets/images/art/%s" % name)


static func ui(name: String) -> Texture2D:
	return texture_at("res://assets/images/ui/%s" % name)


static func card_art(faction: String, mark: String) -> Texture2D:
	var direct := art("%s-%s.jpg" % [faction, mark])
	if direct:
		return direct
	var neutral := art("neutral-%s.jpg" % mark)
	if neutral:
		return neutral
	return art("north-pike.jpg")


static func scene_art(faction: String) -> Texture2D:
	return art("bg-%s.jpg" % faction)


static func hero_art(faction: String) -> Texture2D:
	return art("hero-%s.png" % faction)


static func line_color(faction: String) -> Color:
	return Color(str(Catalog.LINE_COLOR.get(faction, "#d4c4a0")))


static func faction_color(faction: String) -> Color:
	return Color(str(Catalog.FACTIONS[faction].color))


static func font_file(path: String) -> Font:
	var base = load(path)
	if base == null:
		return ThemeDB.fallback_font
	return base


static func weighted(path: String, weight: int, spacing: int = 0) -> Font:
	var base = load(path)
	if base == null:
		return ThemeDB.fallback_font
	var varied := FontVariation.new()
	varied.base_font = base
	varied.variation_opentype = {"wght": weight}
	if spacing != 0 and varied.has_method("set_spacing"):
		varied.set_spacing(TextServer.SPACING_GLYPH, spacing)
	return varied


static func display(weight: int = 500, spacing: int = 0) -> Font:
	return weighted("res://assets/fonts/CormorantGaramond.ttf", weight, spacing)


static func display_italic() -> Font:
	return weighted("res://assets/fonts/CormorantGaramond-Italic.ttf", 500, 0)


static func sans(weight: int = 500) -> Font:
	return weighted("res://assets/fonts/Manrope.ttf", weight, 0)


static func card_font(weight: int = 600) -> Font:
	return weighted("res://assets/fonts/Oswald.ttf", weight, 0)
