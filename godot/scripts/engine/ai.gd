class_name ZAi
extends RefCounted

const Rules = preload("res://scripts/engine/engine.gd")
const Catalog = preload("res://scripts/engine/catalog.gd")


static func _lead(state: Dictionary) -> int:
	return Rules.side_power(state, "opponent") - Rules.side_power(state, "player")


static func _pending_action(state: Dictionary) -> Dictionary:
	var pending = state.pending
	if pending == null:
		return {"type": "pass"}
	var kind := str(pending.kind)
	if kind == "agile":
		return {"type": "pick-row", "row": "field"}
	if kind == "horn" or kind == "leader-horn":
		var best := "field"
		var best_power := -1
		for row in Catalog.ROWS:
			if state.rows.opponent[row].horn:
				continue
			var power := Rules.row_power(state, "opponent", row)
			if power >= best_power:
				best = row
				best_power = power
		return {"type": "pick-row", "row": best}
	if kind == "medic" or kind == "leader-revive":
		var options := Rules._stable_sort(Rules.revive_options(state, "opponent").duplicate(), func(a, b):
			return int(Catalog.def_of(b.defId).power) < int(Catalog.def_of(a.defId).power)
		)
		if options.is_empty():
			return {"type": "skip"}
		return {"type": "pick-card", "instanceId": options[0].instanceId}
	if kind == "leader-edict":
		var options := Rules._stable_sort(Rules.revive_options(state, "player").duplicate(), func(a, b):
			return int(Catalog.def_of(b.defId).power) < int(Catalog.def_of(a.defId).power)
		)
		if options.is_empty():
			return {"type": "cancel"}
		return {"type": "pick-card", "instanceId": options[0].instanceId}
	if kind == "leader-weather":
		var cards := Rules.weather_choices(state, "opponent")
		if cards.is_empty():
			return {"type": "cancel"}
		return {"type": "pick-weather", "defId": cards[0].defId}
	if kind == "leader-muster":
		var groups := Rules._stable_sort(Rules.muster_choices(state, "opponent").duplicate(), func(a, b):
			return int(a.count) > int(b.count)
		)
		if groups.is_empty():
			return {"type": "cancel"}
		return {"type": "pick-muster", "musterId": groups[0].musterId}
	return {"type": "cancel"}


static func _play_out(state: Dictionary, action: Dictionary, follow = null) -> Dictionary:
	var next := Rules.apply_action(state, "opponent", action)
	if is_same(next, state):
		return state
	if follow != null and next.pending != null:
		var stepped := Rules.apply_action(next, "opponent", follow)
		if not is_same(stepped, next):
			next = stepped
	var guard := 0
	while next.pending != null and next.turn == "opponent" and next.phase == "play" and guard < 4:
		guard += 1
		var stepped := Rules.apply_action(next, "opponent", _pending_action(next))
		if is_same(stepped, next):
			break
		next = stepped
	return next


static func _assess(before: Dictionary, after: Dictionary, from_hand: bool, card, force_tactical: bool) -> Dictionary:
	var delta: int = int(after.opponent.hand.size()) - int(before.opponent.hand.size())
	var draws := maxi(0, (delta + 1) if from_hand else delta)
	var swing := _lead(after) - _lead(before)
	var spy := card != null and Catalog.on(card.get("spy", false))
	var tactical := force_tactical or (card != null and (Catalog.on(card.get("spy", false)) or Catalog.on(card.get("weather", false)) or Catalog.on(card.get("scorch", false)) or Catalog.on(card.get("horn", false))))
	var hero_tax := 0
	if card != null and card.get("hero", false) and int(before.opponent.lives) > 1 and Rules.side_power(before, "opponent") + 6 >= Rules.side_power(before, "player"):
		hero_tax = 6
	var spy_bonus := 6 if spy and int(before.round) == 1 else 0
	var value := float(swing + draws * 8 + spy_bonus - hero_tax - 2)
	if after.matchWinner == "opponent":
		value = 5000.0
	if after.matchWinner == "player":
		value = -5000.0
	return {"value": value, "swing": swing, "draws": draws, "spy": spy, "tactical": tactical, "after": after}


static func _consider(before: Dictionary, action: Dictionary, follow, from_hand: bool, card, tactical := false):
	var after := _play_out(before, action, follow)
	if int(after.seq) == int(before.seq):
		return null
	var idea := _assess(before, after, from_hand, card, tactical)
	idea.action = action
	idea.follow = follow
	return idea


static func _ideas(state: Dictionary) -> Array:
	var list: Array = []
	for card in state.opponent.hand:
		var card_def: Dictionary = Catalog.def_of(card.defId)
		if card_def.get("decoy", false):
			continue
		if card_def.get("horn", false):
			for row in Catalog.ROWS:
				var built = _consider(state, {"type": "play", "instanceId": card.instanceId}, {"type": "pick-row", "row": row}, true, card_def)
				if built != null:
					list.append(built)
			continue
		var built = _consider(state, {"type": "play", "instanceId": card.instanceId}, null, true, card_def)
		if built != null:
			list.append(built)
	if not Rules.leader_available(state, "opponent"):
		return list
	var leader := Catalog.leader_by_id(state.opponent.leaderId)
	if leader.kind == "clear" or leader.kind == "spy":
		var spy_card = null
		if leader.kind == "spy":
			for item in state.opponent.deck:
				if Catalog.def_of(item.defId).get("spy", false):
					spy_card = Catalog.def_of(item.defId)
					break
		var built = _consider(state, {"type": "leader"}, null, false, spy_card, true)
		if built != null:
			list.append(built)
	if leader.kind == "horn":
		for row in Catalog.ROWS:
			if state.rows.opponent[row].horn:
				continue
			var built = _consider(state, {"type": "leader"}, {"type": "pick-row", "row": row}, false, null, true)
			if built != null:
				list.append(built)
	if leader.kind == "weather":
		for card in Rules.weather_choices(state, "opponent"):
			var built = _consider(state, {"type": "leader"}, {"type": "pick-weather", "defId": card.defId}, false, Catalog.def_of(card.defId), true)
			if built != null:
				list.append(built)
	if leader.kind == "muster":
		for group in Rules.muster_choices(state, "opponent"):
			var built = _consider(state, {"type": "leader"}, {"type": "pick-muster", "musterId": group.musterId}, false, null, true)
			if built != null:
				list.append(built)
	if leader.kind == "edict" or leader.kind == "revive":
		var options := Rules.revive_options(state, "player" if leader.kind == "edict" else "opponent")
		var ranked := Rules._stable_sort(options.duplicate(), func(a, b):
			return int(Catalog.def_of(a.defId).power) > int(Catalog.def_of(b.defId).power)
		)
		if not ranked.is_empty():
			var best = ranked[0]
			var built = _consider(state, {"type": "leader"}, {"type": "pick-card", "instanceId": best.instanceId}, false, null, true)
			if built != null:
				list.append(built)
	return list


static func _wins(before: Dictionary, idea: Dictionary) -> bool:
	var mine := Rules.side_power(idea.after, "opponent")
	var theirs := Rules.side_power(idea.after, "player")
	var win_tie: bool = str(before.opponent.faction) == "crown" and str(before.player.faction) != "crown"
	return mine > theirs or (mine == theirs and win_tie)


static func _best_of(list: Array):
	if list.is_empty():
		return null
	var ranked := Rules._stable_sort(list.duplicate(), func(a, b): return float(a.value) > float(b.value))
	return ranked[0]


static func _choose(state: Dictionary, list: Array):
	if list.is_empty():
		return null
	var mine := Rules.side_power(state, "opponent")
	var theirs := Rules.side_power(state, "player")
	var gap := mine - theirs
	var win_tie: bool = str(state.opponent.faction) == "crown" and str(state.player.faction) != "crown"
	var ahead: bool = gap > 0 or (gap == 0 and win_tie)
	var safe_tie: bool = gap == 0 and not win_tie and int(state.player.lives) == 1 and int(state.opponent.lives) > 1
	var best_swing := -1000000000
	for item in list:
		best_swing = maxi(best_swing, int(item.swing))
	var winning: Array = []
	for item in list:
		if _wins(state, item) and int(item.swing) >= 0:
			winning.append(item)
	winning = Rules._stable_sort(winning, func(a, b): return int(a.swing) < int(b.swing))
	if state.player.passed:
		if ahead or safe_tie:
			return null
		if not winning.is_empty():
			return winning[0]
		if int(state.opponent.lives) > 1:
			var spies: Array = []
			for item in list:
				if item.spy and int(item.draws) > 0:
					spies.append(item)
			spies = Rules._stable_sort(spies, func(a, b):
				if int(a.draws) != int(b.draws):
					return int(a.draws) > int(b.draws)
				return float(a.value) > float(b.value)
			)
			return spies[0] if not spies.is_empty() else null
		var ranked_dump: Array = Rules._stable_sort(list.duplicate(), func(a, b): return int(a.swing) > int(b.swing))
		var dump = ranked_dump[0]
		return dump if dump != null and int(dump.swing) > 0 else null
	if int(state.opponent.lives) > 1 and theirs - mine > best_swing + 3:
		var spies: Array = []
		for item in list:
			if item.spy and int(item.draws) > 0 and int(state.round) == 1:
				spies.append(item)
		spies = Rules._stable_sort(spies, func(a, b): return float(a.value) > float(b.value))
		return spies[0] if not spies.is_empty() else null
	var bank := gap >= 6 or (gap > 0 and int(state.opponent.lives) > 1)
	if bank:
		var safe: Array = []
		for item in list:
			if item.tactical and float(item.value) >= 4.0 and Rules.side_power(item.after, "opponent") >= Rules.side_power(item.after, "player"):
				safe.append(item)
		return _best_of(safe)
	var best = _best_of(list)
	if best != null and float(best.value) >= 0.0:
		return best
	if int(state.opponent.lives) == 1:
		var urgent = Rules._stable_sort(list.duplicate(), func(a, b): return int(a.swing) > int(b.swing))[0]
		if urgent != null and int(urgent.swing) > 0:
			return urgent
	return null


static func take_ai_turn(state: Dictionary) -> Dictionary:
	if state.phase != "play" or state.turn != "opponent" or state.opponent.passed:
		return state
	var next := state
	if next.pending == null:
		var choice = _choose(next, _ideas(next))
		if choice == null:
			next = Rules.apply_action(next, "opponent", {"type": "pass"})
		else:
			next = _play_out(next, choice.action, choice.follow)
	var guard := 0
	while next.pending != null and next.turn == "opponent" and next.phase == "play" and guard < 5:
		guard += 1
		var stepped := Rules.apply_action(next, "opponent", _pending_action(next))
		if is_same(stepped, next):
			break
		next = stepped
	return next
