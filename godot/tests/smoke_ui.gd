extends SceneTree

const Rules = preload("res://scripts/engine/engine.gd")


func _initialize() -> void:
	DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_WINDOWED)
	call_deferred("_run")


func _run() -> void:
	await _capture(Vector2i(1280, 720), "1280x720")
	await _capture(Vector2i(1600, 720), "1600x720")
	quit(0)


func _capture(window_size: Vector2i, tag: String) -> void:
	DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_WINDOWED)
	DisplayServer.window_set_size(window_size)
	for _i in 4:
		await process_frame
	print("WINDOW ", tag, " ", DisplayServer.window_get_size(), " mode ", DisplayServer.window_get_mode())
	var packed: PackedScene = load("res://scenes/main.tscn")
	var node = packed.instantiate()
	root.add_child(node)
	for _i in 5:
		await process_frame
	print("VIEW ", tag, " ", node.size)
	_save(tag + "-menu")
	node._start("north", "north-banner")
	var table = node.get_child(1)
	var state = table.state
	state = Rules.give(state, "player", "field", "north-cross")
	state = Rules.give(state, "opponent", "field", "crown-silk")
	table._set_state(state)
	for _i in 6:
		await process_frame
	_save(tag + "-board")
	table._open_inspect("north-cross")
	for _i in 4:
		await process_frame
	_save(tag + "-inspect")
	table._close_modal()
	table.state.phase = "choose-starter"
	table._fill_overlay()
	table._present_panel()
	for _i in 4:
		await process_frame
	_save(tag + "-starter")
	node.queue_free()
	for _i in 2:
		await process_frame


func _save(tag: String) -> void:
	var image := root.get_texture().get_image()
	var path := "/opt/cursor/artifacts/znamena-%s.png" % tag
	if image:
		image.save_png(path)
		print("SHOT ", tag, " ", image.get_width(), "x", image.get_height())
	else:
		print("NO SHOT ", tag)
