extends SceneTree

const Rules = preload("res://scripts/engine/engine.gd")
const Catalog = preload("res://scripts/engine/catalog.gd")
const Ai = preload("res://scripts/engine/ai.gd")

var failures: Array = []


func _initialize() -> void:
	_test_rng()
	_test_decks()
	_test_bond_weather_horn()
	_test_scorch()
	_test_spy()
	_test_muster()
	_test_decoy()
	_test_horn()
	_test_tie()
	_test_watch_and_pack()
	_test_forest_path()
	_test_wrong_turn()
	_test_ai_safe_lead()
	_test_ai_closer()
	_test_full_matches()
	if failures.is_empty():
		print("ALL TESTS PASSED")
		quit(0)
	else:
		print("FAILED %s" % failures.size())
		for line in failures:
			print("FAIL ", line)
		quit(1)


func expect(cond: bool, msg: String) -> void:
	if cond:
		print("PASS ", msg)
	else:
		failures.append(msg)
		print("FAIL ", msg)


func expect_eq(actual, expected, msg: String) -> void:
	expect(actual == expected, "%s (got %s expected %s)" % [msg, actual, expected])


func _count(cards: Array, def_id: String) -> int:
	var n := 0
	for card in cards:
		if card.defId == def_id:
			n += 1
	return n


func _has(cards: Array, def_id: String) -> bool:
	return _count(cards, def_id) > 0


func _test_rng() -> void:
	var seeds := [2693097702, 2847521522, 774993908, 4050003011, 1087130701]
	var suffixes := ["18jefhi", "1b3c9o2", "ctet4k", "1uz9mbn", "hz8zf1"]
	var state := Rules.fresh(1)
	for i in seeds.size():
		state = Rules.give(state, "player", "deck", "north-pike")
		expect_eq(int(state.seed), seeds[i], "rng seed %s" % i)
		expect(str(state.player.deck[i].instanceId).ends_with("-" + suffixes[i]), "rng id %s %s" % [i, state.player.deck[i].instanceId])


func _test_decks() -> void:
	Catalog._ensure()
	var ok := true
	for faction in Catalog.FACTION_IDS:
		if Catalog.DECKS[faction].size() != 25:
			ok = false
		for id in Catalog.DECKS[faction]:
			if Catalog.def_of(id).is_empty():
				ok = false
	expect(ok, "decks are full and every card exists")


func _test_bond_weather_horn() -> void:
	var state := Rules.fresh()
	state = Rules.give(state, "player", "field", "north-pike")
	state = Rules.give(state, "player", "field", "north-pike")
	var pike = state.rows.player.field.cards[0]
	expect_eq(Rules.card_power(state, "player", "field", pike), 8, "bond doubles two pikes")
	state = state.duplicate(true)
	state.weather.field = true
	expect_eq(Rules.card_power(state, "player", "field", pike), 1, "weather drops the bond to 1")
	state.rows.player.field.horn = true
	expect_eq(Rules.card_power(state, "player", "field", pike), 2, "horn doubles weathered power")
	state = Rules.give(state, "player", "field", "north-marshal")
	var hero = null
	for card in state.rows.player.field.cards:
		if card.defId == "north-marshal":
			hero = card
	expect_eq(Rules.card_power(state, "player", "field", hero), 10, "hero ignores weather and horn")


func _test_scorch() -> void:
	var state := Rules.fresh()
	state = Rules.give(state, "player", "field", "north-marshal")
	state = Rules.give(state, "opponent", "field", "pack-berserk")
	state = Rules.give(state, "opponent", "field", "pack-berserk")
	state = Rules.give(state, "player", "hand", "scorch")
	var id: String = state.player.hand[0].instanceId
	state = Rules.apply_action(state, "player", {"type": "play", "instanceId": id})
	expect_eq(state.rows.player.field.cards.size(), 1, "scorch leaves the hero")
	expect_eq(state.rows.opponent.field.cards.size(), 0, "scorch clears the tied row")
	expect_eq(_count(state.opponent.discard, "pack-berserk"), 2, "both berserks are discarded")


func _test_spy() -> void:
	var state := Rules.fresh()
	state = Rules.give(state, "player", "hand", "crown-silk")
	state = Rules.give(state, "player", "deck", "north-pike")
	state = Rules.give(state, "player", "deck", "north-cross")
	state = Rules.give(state, "player", "deck", "frost")
	var id: String = state.player.hand[0].instanceId
	state = Rules.apply_action(state, "player", {"type": "play", "instanceId": id})
	expect_eq(state.rows.opponent.field.cards[0].defId, "crown-silk", "spy sits on the opponent")
	expect_eq(state.player.hand.size(), 2, "spy draws two")
	expect_eq(state.player.deck.size(), 1, "spy leaves one in the deck")
	expect_eq(Rules.side_power(state, "opponent"), 9, "spy scores for the opponent")
	expect_eq(Rules.side_power(state, "player"), 0, "spy scores nothing for the player")


func _test_muster() -> void:
	var state := Rules.fresh(1, "forest", "pack")
	state = Rules.give(state, "player", "hand", "forest-archer")
	state = Rules.give(state, "player", "deck", "forest-archer")
	state = Rules.give(state, "player", "deck", "forest-archer")
	state = Rules.give(state, "player", "deck", "frost")
	var id: String = state.player.hand[0].instanceId
	state = Rules.apply_action(state, "player", {"type": "play", "instanceId": id})
	expect(state.pending == null, "muster does not wait for a row")
	expect_eq(state.rows.player.field.cards.size(), 3, "muster pulls the pack")
	expect_eq(state.player.deck.size(), 1, "muster leaves the frost")
	expect_eq(Rules.side_power(state, "player"), 9, "three archers score nine")


func _test_decoy() -> void:
	var state := Rules.fresh()
	state = Rules.give(state, "player", "field", "north-captain")
	state = Rules.give(state, "player", "hand", "decoy")
	var target: String = state.rows.player.field.cards[0].instanceId
	var id: String = state.player.hand[0].instanceId
	state = Rules.apply_action(state, "player", {"type": "play", "instanceId": id})
	state = Rules.apply_action(state, "player", {"type": "pick-card", "instanceId": target})
	expect_eq(state.player.hand[0].defId, "north-captain", "decoy returns the captain")
	expect_eq(state.rows.player.field.cards[0].defId, "decoy", "decoy stays on the row")
	expect_eq(Rules.side_power(state, "player"), 0, "decoy has no power")


func _test_horn() -> void:
	var state := Rules.fresh()
	state = Rules.give(state, "player", "field", "north-sapper")
	state = Rules.give(state, "player", "hand", "horn")
	var id: String = state.player.hand[0].instanceId
	state = Rules.apply_action(state, "player", {"type": "play", "instanceId": id})
	state = Rules.apply_action(state, "player", {"type": "pick-row", "row": "field"})
	expect_eq(state.rows.player.field.horn, true, "horn marks the row")
	expect_eq(Rules.side_power(state, "player"), 10, "horn doubles the sapper")


func _test_tie() -> void:
	var tied := Rules.apply_action(Rules.fresh(1, "north", "pack"), "player", {"type": "pass"})
	expect_eq(tied.phase, "round-end", "a tie closes the round")
	expect_eq(tied.recap[0].winner, "tie", "a tie is a tie")
	expect_eq(tied.player.lives, 1, "tie costs the player a banner")
	expect_eq(tied.opponent.lives, 1, "tie costs the opponent a banner")
	var crowned := Rules.apply_action(Rules.fresh(1, "north", "crown"), "player", {"type": "pass"})
	expect_eq(crowned.recap[0].winner, "opponent", "the Black Crown takes the tie")
	expect_eq(crowned.player.lives, 1, "crown tie costs the player")
	expect_eq(crowned.opponent.lives, 2, "crown tie spares the crown")


func _test_watch_and_pack() -> void:
	var state := Rules.fresh(1, "north", "pack")
	state = Rules.give(state, "player", "field", "north-marshal")
	state = Rules.give(state, "player", "deck", "north-pike")
	state = Rules.apply_action(state, "player", {"type": "pass"})
	expect_eq(state.phase, "round-end", "watch round closes")
	expect_eq(state.player.hand[0].defId, "north-pike", "the watch draws after a win")
	expect_eq(state.opponent.lives, 1, "the pack loses a banner")
	var pack := Rules.fresh(2, "pack", "north")
	pack = Rules.give(pack, "player", "field", "pack-alpha")
	pack = Rules.apply_action(pack, "player", {"type": "pass"})
	expect_eq(pack.stayed.card.defId, "pack-alpha", "the pack keeps a body")
	pack = Rules.apply_action(pack, "player", {"type": "continue"})
	expect_eq(pack.round, 2, "the next round starts")
	expect_eq(pack.rows.player.field.cards[0].defId, "pack-alpha", "the body stays")
	expect_eq(pack.rows.player.field.cards[0].get("linger", false), true, "the body lingers")
	expect_eq(pack.weather.field, false, "weather clears between rounds")


func _test_forest_path() -> void:
	var state := Rules.create_match("forest", "forest-path", 1)
	expect_eq(state.phase, "mulligan", "forest path starts in the mulligan")
	expect_eq(state.player.hand.size(), 10, "the opening hand has ten cards")
	for card in state.player.hand.slice(0, 5):
		state = Rules.apply_action(state, "player", {"type": "toggle-mulligan", "instanceId": card.instanceId})
	expect_eq(state.mulligan.size(), 4, "forest path can swap four cards and not five")


func _test_wrong_turn() -> void:
	var state := Rules.fresh()
	state = Rules.give(state, "player", "hand", "north-pike")
	state = state.duplicate(true)
	state.turn = "opponent"
	var next := Rules.apply_action(state, "player", {"type": "play", "instanceId": state.player.hand[0].instanceId})
	expect(is_same(next, state), "a player cannot act on the opponent's turn")


func _test_ai_safe_lead() -> void:
	var ahead := Rules.fresh()
	ahead = Rules.give(ahead, "opponent", "siege", "pack-giant")
	ahead = Rules.give(ahead, "opponent", "hand", "pack-berserk")
	ahead = ahead.duplicate(true)
	ahead.turn = "opponent"
	ahead = Ai.take_ai_turn(ahead)
	expect_eq(ahead.phase, "round-end", "the opponent passes a safe lead")
	expect_eq(ahead.recap.back().winner, "opponent", "the safe lead wins the round")
	expect(_has(ahead.opponent.hand, "pack-berserk"), "the berserk stays in hand")
	var closing := Rules.fresh()
	closing = Rules.give(closing, "opponent", "field", "pack-alpha")
	closing = closing.duplicate(true)
	closing.turn = "opponent"
	closing.player.passed = true
	closing = Ai.take_ai_turn(closing)
	expect_eq(closing.phase, "round-end", "the opponent closes a won round")
	expect_eq(closing.recap.back().winner, "opponent", "the closed round is theirs")


func _test_ai_closer() -> void:
	var state := Rules.fresh()
	state = Rules.give(state, "player", "field", "north-captain")
	state = Rules.give(state, "opponent", "hand", "pack-berserk")
	state = Rules.give(state, "opponent", "hand", "pack-giant")
	state = state.duplicate(true)
	state.turn = "opponent"
	state.player.passed = true
	state = Ai.take_ai_turn(state)
	expect(_has(state.rows.opponent.siege.cards, "pack-giant"), "the opponent spends the giant")
	expect(not _has(state.rows.opponent.field.cards, "pack-berserk"), "the opponent keeps the card that still loses")


func _human(state: Dictionary) -> Dictionary:
	var pending = state.pending
	if pending != null and (pending.kind == "agile" or pending.kind == "horn" or pending.kind == "leader-horn"):
		return Rules.apply_action(state, "player", {"type": "pick-row", "row": "field"})
	if pending != null and pending.kind == "decoy":
		var targets: Array = Rules.decoy_targets(state, "player")
		if targets.is_empty():
			return Rules.apply_action(state, "player", {"type": "cancel"})
		return Rules.apply_action(state, "player", {"type": "pick-card", "instanceId": targets[0].card.instanceId})
	if pending != null and (pending.kind == "medic" or pending.kind == "leader-revive"):
		var options: Array = Rules.revive_options(state, "player")
		if options.is_empty():
			return Rules.apply_action(state, "player", {"type": "skip"})
		return Rules.apply_action(state, "player", {"type": "pick-card", "instanceId": options[0].instanceId})
	if pending != null and pending.kind == "leader-edict":
		var options: Array = Rules.revive_options(state, "opponent")
		if options.is_empty():
			return Rules.apply_action(state, "player", {"type": "cancel"})
		return Rules.apply_action(state, "player", {"type": "pick-card", "instanceId": options[0].instanceId})
	if pending != null and pending.kind == "leader-weather":
		var cards: Array = Rules.weather_choices(state, "player")
		if cards.is_empty():
			return Rules.apply_action(state, "player", {"type": "cancel"})
		return Rules.apply_action(state, "player", {"type": "pick-weather", "defId": cards[0].defId})
	if pending != null and pending.kind == "leader-muster":
		var groups: Array = Rules.muster_choices(state, "player")
		if groups.is_empty():
			return Rules.apply_action(state, "player", {"type": "cancel"})
		return Rules.apply_action(state, "player", {"type": "pick-muster", "musterId": groups[0].musterId})
	if state.player.hand.is_empty():
		return Rules.apply_action(state, "player", {"type": "pass"})
	var played := Rules.apply_action(state, "player", {"type": "play", "instanceId": state.player.hand[0].instanceId})
	if is_same(played, state):
		return Rules.apply_action(state, "player", {"type": "pass"})
	return played


func _test_full_matches() -> void:
	var leaders := {
		"north": "north-banner",
		"crown": "crown-shadow",
		"forest": "forest-fog",
		"pack": "pack-howl",
	}
	for faction in Catalog.FACTION_IDS:
		for seed in [3, 11, 21]:
			var state := Rules.create_match(faction, leaders[faction], seed)
			var guard := 0
			while state.phase != "match-end" and guard < 250:
				guard += 1
				var before := int(state.seq)
				var next: Dictionary = state
				if state.phase == "mulligan":
					next = Rules.apply_action(state, "player", {"type": "confirm-mulligan"})
				elif state.phase == "choose-starter":
					next = Rules.apply_action(state, "player", {"type": "choose-starter", "starter": "player"})
				elif state.phase == "round-end":
					next = Rules.apply_action(state, "player", {"type": "continue"})
				elif state.turn == "opponent":
					next = Ai.take_ai_turn(state)
				else:
					next = _human(state)
				if is_same(next, state) or (int(next.seq) == before and next.phase == state.phase):
					var passed: Dictionary = next
					if state.turn == "player" and state.phase == "play":
						passed = Rules.apply_action(state, "player", {"type": "pass"})
					if is_same(passed, state):
						expect(false, "%s seed %s stalled in %s" % [faction, seed, state.phase])
						return
					state = passed
				else:
					state = next
			expect(state.phase == "match-end", "%s seed %s finishes" % [faction, seed])
			expect(int(state.player.lives) == 0 or int(state.opponent.lives) == 0, "%s seed %s loses a side" % [faction, seed])
			expect(int(state.player.lives) >= 0 and int(state.opponent.lives) >= 0, "%s seed %s lives stay non-negative" % [faction, seed])
