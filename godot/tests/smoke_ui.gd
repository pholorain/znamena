extends SceneTree

func _initialize() -> void:
	var packed: PackedScene = load("res://scenes/main.tscn")
	var node = packed.instantiate()
	root.add_child(node)
	call_deferred("_shoot", node)


func _shoot(node: Node) -> void:
	for _i in 3:
		await process_frame
	var menu := root.get_texture().get_image()
	if menu:
		menu.save_png("/opt/cursor/artifacts/znamena-menu.png")
		print("MENU ", menu.get_width(), "x", menu.get_height())
	node._start("north", "north-banner")
	for _i in 8:
		await process_frame
	var image := root.get_texture().get_image()
	if image:
		image.save_png("/opt/cursor/artifacts/znamena-table.png")
		print("SHOT ", image.get_width(), "x", image.get_height())
	else:
		print("NO SHOT")
	quit(0)
