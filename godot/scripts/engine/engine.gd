class_name ZEngine
extends RefCounted

const Catalog = preload("res://scripts/engine/catalog.gd")

const SIDES: Array = ["player", "opponent"]
const QUIET := {
	"north": "north-shield",
	"crown": "crown-edict",
	"forest": "forest-path",
	"pack": "pack-blood",
}


static func other(side: String) -> String:
	return "opponent" if side == "player" else "player"


static func mulligan_limit(leader_id: String) -> int:
	return 4 if leader_id == "forest-path" else 2


static func to_uint32(n: int) -> int:
	return n & 0xFFFFFFFF


static func to_int32(n: int) -> int:
	var u := n & 0xFFFFFFFF
	if u >= 0x80000000:
		return u - 0x100000000
	return u


static func ushr(n: int, bits: int) -> int:
	return to_uint32(n) >> bits


static func imul(a: int, b: int) -> int:
	return to_int32(to_int32(a) * to_int32(b))


static func bxor(a: int, b: int) -> int:
	return to_int32(to_int32(a) ^ to_int32(b))


static func bor(a: int, b: int) -> int:
	return to_int32(to_int32(a) | to_int32(b))


static func to_base36(n: int) -> String:
	var v := to_uint32(n)
	if v == 0:
		return "0"
	var digits := "0123456789abcdefghijklmnopqrstuvwxyz"
	var s := ""
	while v > 0:
		s = digits[v % 36] + s
		v = _idiv(v, 36)
	return s


static func _idiv(n: int, d: int) -> int:
	var q := int(float(n) / float(d))
	while q * d > n:
		q -= 1
	while (q + 1) * d <= n:
		q += 1
	return q


static func _roll(state: Dictionary) -> float:
	var t := to_int32(int(state.seed) + 0x6d2b79f5)
	t = imul(bxor(t, ushr(t, 15)), bor(t, 1))
	var mixed := imul(bxor(t, ushr(t, 7)), bor(t, 61))
	t = bxor(t, t + mixed)
	var value := float(to_uint32(bxor(t, ushr(t, 14)))) / 4294967296.0
	state.seed = to_uint32(t)
	return value


static func _mint(state: Dictionary, def_id: String, owner: String) -> Dictionary:
	_roll(state)
	return {"instanceId": "%s-%s" % [def_id, to_base36(int(state.seed))], "defId": def_id, "owner": owner}


static func _shuffle(state: Dictionary, items: Array) -> Array:
	var arr := items.duplicate()
	var i := arr.size() - 1
	while i > 0:
		var value := _roll(state)
		var j := int(value * float(i + 1))
		var swap = arr[i]
		arr[i] = arr[j]
		arr[j] = swap
		i -= 1
	return arr


static func _empty_row() -> Dictionary:
	return {"cards": [], "horn": false}


static func _empty_rows() -> Dictionary:
	return {
		"player": {"field": _empty_row(), "siege": _empty_row()},
		"opponent": {"field": _empty_row(), "siege": _empty_row()},
	}


static func _blank(faction: String, leader_id: String) -> Dictionary:
	return {
		"faction": faction,
		"leaderId": leader_id,
		"leaderUsed": false,
		"hand": [],
		"deck": [],
		"discard": [],
		"passed": false,
		"lives": 2,
	}


static func _base(seed: int) -> Dictionary:
	return {
		"seed": seed,
		"seq": 1,
		"phase": "play",
		"round": 1,
		"turn": "player",
		"opening": "player",
		"weather": {"field": false, "siege": false},
		"player": _blank("north", QUIET.north),
		"opponent": _blank("pack", QUIET.pack),
		"rows": _empty_rows(),
		"pending": null,
		"mulligan": [],
		"stayed": null,
		"recap": [],
		"log": [],
		"matchWinner": null,
		"lastPlay": null,
	}


static func fresh(seed: int = 1, player_faction: String = "north", opponent_faction: String = "pack") -> Dictionary:
	var state := _base(to_uint32(seed))
	state.player = _blank(player_faction, QUIET[player_faction])
	state.opponent = _blank(opponent_faction, QUIET[opponent_faction])
	return state


static func _log(state: Dictionary, line: String) -> void:
	var logs: Array = [line]
	logs.append_array(state.log)
	state.log = logs.slice(0, 10)


static func _label(state: Dictionary, side: String) -> String:
	return "Вы" if side == "player" else Catalog.FACTIONS[state.opponent.faction].name


static func _stable_sort(items: Array, less: Callable) -> Array:
	var arr := items.duplicate()
	_merge_sort(arr, less)
	return arr


static func _merge_sort(arr: Array, less: Callable) -> void:
	if arr.size() <= 1:
		return
	var mid := int(arr.size() / 2)
	var left := arr.slice(0, mid)
	var right := arr.slice(mid)
	_merge_sort(left, less)
	_merge_sort(right, less)
	var i := 0
	var j := 0
	var k := 0
	while i < left.size() and j < right.size():
		if less.call(right[j], left[i]):
			arr[k] = right[j]
			j += 1
		else:
			arr[k] = left[i]
			i += 1
		k += 1
	while i < left.size():
		arr[k] = left[i]
		i += 1
		k += 1
	while j < right.size():
		arr[k] = right[j]
		j += 1
		k += 1


static func _sort_hand(cards: Array) -> Array:
	var order := {"field": 0, "siege": 1, "special": 2}
	return _stable_sort(cards, func(a, b):
		var da: Dictionary = Catalog.def_of(a.defId)
		var db: Dictionary = Catalog.def_of(b.defId)
		var row_delta: int = int(order[da.row]) - int(order[db.row])
		if row_delta != 0:
			return row_delta < 0
		return int(da.power) > int(db.power)
	)


static func _keep_score(card: Dictionary) -> int:
	if card.get("hero", false):
		return 100
	if card.get("spy", false):
		return 92
	if str(card.get("muster", "")) != "":
		return 84
	if card.get("medic", false):
		return 74
	if Catalog.on(card.get("weather", false)) or card.get("scorch", false) or card.get("horn", false):
		return 66
	if card.get("morale", false):
		return 55
	if str(card.get("bond", "")) != "":
		return 50
	if card.get("agile", false):
		return 40 + int(card.power)
	if card.get("decoy", false):
		return 22
	return 30 + int(card.power)


static func card_power(state: Dictionary, side: String, row: String, card: Dictionary) -> int:
	var card_def := Catalog.def_of(card.defId)
	if not Catalog.is_unit(card_def):
		return 0
	if card_def.get("hero", false):
		return int(card_def.power)
	var mates: Array = state.rows[side][row].cards
	var power := int(card_def.power)
	var bond := str(card_def.get("bond", ""))
	if bond != "":
		var copies := 0
		for mate in mates:
			var mate_def: Dictionary = Catalog.def_of(mate.defId)
			if not mate_def.get("hero", false) and str(mate_def.get("bond", "")) == bond:
				copies += 1
		power = int(card_def.power) * copies
	if state.weather[row]:
		power = 1
	var morale := 0
	for mate in mates:
		if mate.instanceId == card.instanceId:
			continue
		var mate_def: Dictionary = Catalog.def_of(mate.defId)
		if mate_def.get("morale", false) and not mate_def.get("hero", false):
			morale += 1
	power += morale
	if state.rows[side][row].horn:
		power *= 2
	return power


static func row_power(state: Dictionary, side: String, row: String) -> int:
	var sum := 0
	for card in state.rows[side][row].cards:
		sum += card_power(state, side, row, card)
	return sum


static func side_power(state: Dictionary, side: String) -> int:
	var sum := 0
	for row in Catalog.ROWS:
		sum += row_power(state, side, row)
	return sum


static func decoy_targets(state: Dictionary, side: String) -> Array:
	var targets: Array = []
	for row in Catalog.ROWS:
		for card in state.rows[side][row].cards:
			if card.owner == side and Catalog.is_reviveable(Catalog.def_of(card.defId)):
				targets.append({"row": row, "card": card})
	return targets


static func revive_options(state: Dictionary, side: String) -> Array:
	var out: Array = []
	for card in state[side].discard:
		if Catalog.is_reviveable(Catalog.def_of(card.defId)):
			out.append(card)
	return out


static func weather_choices(state: Dictionary, side: String) -> Array:
	var seen := {}
	var choices: Array = []
	for card in state[side].deck:
		var card_def := Catalog.def_of(card.defId)
		if not Catalog.on(card_def.get("weather", false)) or seen.has(card.defId):
			continue
		seen[card.defId] = true
		choices.append(card)
	return choices


static func muster_choices(state: Dictionary, side: String) -> Array:
	var groups := {}
	var order: Array = []
	for card in state[side].deck:
		var card_def := Catalog.def_of(card.defId)
		var muster := str(card_def.get("muster", ""))
		if muster == "":
			continue
		if groups.has(muster):
			groups[muster].count += 1
		else:
			groups[muster] = {"musterId": muster, "name": card_def.name, "count": 1}
			order.append(muster)
	var out: Array = []
	for muster in order:
		out.append(groups[muster])
	return out


static func leader_available(state: Dictionary, side: String) -> bool:
	if state.phase != "play" or state.turn != side or state.pending != null or state[side].passed:
		return false
	if state[side].leaderUsed:
		return false
	var leader := Catalog.leader_by_id(state[side].leaderId)
	match str(leader.kind):
		"mulligan":
			return false
		"clear":
			return Catalog.on(state.weather.field) or Catalog.on(state.weather.siege)
		"horn":
			for row in Catalog.ROWS:
				if not state.rows[side][row].horn:
					return true
			return false
		"spy":
			for card in state[side].deck:
				if Catalog.def_of(card.defId).get("spy", false):
					return true
			return false
		"edict":
			return not revive_options(state, other(side)).is_empty()
		"weather":
			return not weather_choices(state, side).is_empty()
		"muster":
			return not muster_choices(state, side).is_empty()
		"revive":
			return not revive_options(state, side).is_empty()
		_:
			return false


static func _place(state: Dictionary, side: String, row: String, card: Dictionary) -> void:
	state.rows[side][row].cards.append(card)


static func _remove_from_row(state: Dictionary, side: String, row: String, instance_id: String) -> void:
	var next: Array = []
	for card in state.rows[side][row].cards:
		if card.instanceId != instance_id:
			next.append(card)
	state.rows[side][row].cards = next


static func _strip(card: Dictionary) -> Dictionary:
	return {"instanceId": card.instanceId, "defId": card.defId, "owner": card.owner}


static func _to_discard(state: Dictionary, owner: String, card: Dictionary) -> void:
	state[owner].discard.append(_strip(card))


static func _draw(state: Dictionary, side: String, count: int) -> void:
	var deck: Array = state[side].deck
	var take: int = mini(count, deck.size())
	if take == 0:
		return
	var drawn: Array = deck.slice(0, take)
	state[side].deck = deck.slice(take)
	var hand: Array = state[side].hand.duplicate()
	hand.append_array(drawn)
	state[side].hand = hand


static func _set_horn(state: Dictionary, side: String, row: String) -> void:
	state.rows[side][row].horn = true


static func _apply_weather(state: Dictionary, weather: String) -> void:
	if weather == "clear":
		state.weather = {"field": false, "siege": false}
	else:
		state.weather[weather] = true


static func _pull_muster(state: Dictionary, owner: String, muster_id: String, agile_row: String) -> void:
	var pulled: Array = []
	var rest: Array = []
	for card in state[owner].deck:
		if str(Catalog.def_of(card.defId).get("muster", "")) == muster_id:
			pulled.append(card)
		else:
			rest.append(card)
	if pulled.is_empty():
		return
	state[owner].deck = rest
	for card in pulled:
		var card_def: Dictionary = Catalog.def_of(card.defId)
		var row: String = agile_row if card_def.get("agile", false) and agile_row != "" else str(card_def.row)
		var destination := other(owner) if card_def.get("spy", false) else owner
		_place(state, destination, row, card)
		if card_def.get("spy", false):
			_draw(state, owner, 2)


static func _apply_scorch(state: Dictionary) -> Array:
	var found: Array = []
	for side in SIDES:
		for row in Catalog.ROWS:
			for card in state.rows[side][row].cards:
				var card_def: Dictionary = Catalog.def_of(card.defId)
				if card_def.get("hero", false) or not Catalog.is_unit(card_def):
					continue
				found.append({"side": side, "row": row, "card": card, "power": card_power(state, side, row, card)})
	var max_power := 0
	for entry in found:
		max_power = maxi(max_power, int(entry.power))
	if max_power <= 0:
		return []
	var names: Array = []
	for entry in found:
		if int(entry.power) != max_power:
			continue
		_remove_from_row(state, entry.side, entry.row, entry.card.instanceId)
		_to_discard(state, entry.card.owner, entry.card)
		names.append(Catalog.def_of(entry.card.defId).name)
	return names


static func _finish(state: Dictionary, actor: String) -> void:
	if state.phase != "play":
		return
	var foe := other(actor)
	if state[foe].passed:
		_auto_pass(state, actor)
		return
	state.turn = foe
	_auto_pass(state, foe)


static func _auto_pass(state: Dictionary, side: String) -> void:
	if state.phase != "play" or state.pending != null or state.turn != side or state[side].passed:
		return
	if state[side].hand.size() > 0 or leader_available(state, side):
		return
	_pass(state, side)


static func _pass(state: Dictionary, side: String) -> bool:
	if state.phase != "play" or state.pending != null or state.turn != side or state[side].passed:
		return false
	state[side].passed = true
	if side == "player":
		_log(state, "Вы пасуете.")
	else:
		_log(state, "%s пасует." % _label(state, side))
	if state[other(side)].passed:
		_end_round(state)
	else:
		state.turn = other(side)
		_auto_pass(state, other(side))
	return true


static func _forest_starter(state: Dictionary, forest_side: String) -> String:
	var foe := other(forest_side)
	return foe if int(state[forest_side].lives) >= int(state[foe].lives) else forest_side


static func _end_round(state: Dictionary) -> void:
	var player_score := side_power(state, "player")
	var opponent_score := side_power(state, "opponent")
	var winner := "tie"
	if player_score > opponent_score:
		winner = "player"
	elif opponent_score > player_score:
		winner = "opponent"
	elif state.player.faction == "crown" and state.opponent.faction != "crown":
		winner = "player"
	elif state.opponent.faction == "crown" and state.player.faction != "crown":
		winner = "opponent"
	state.pending = null
	state.player.lives = int(state.player.lives) - (1 if winner == "opponent" or winner == "tie" else 0)
	state.player.passed = false
	state.opponent.lives = int(state.opponent.lives) - (1 if winner == "player" or winner == "tie" else 0)
	state.opponent.passed = false
	state.recap.append({"round": state.round, "player": player_score, "opponent": opponent_score, "winner": winner})
	if winner == "tie":
		_log(state, "Ничья, %s:%s. Гаснет по знамени." % [player_score, opponent_score])
	elif winner == "player":
		_log(state, "Раунд ваш, %s:%s." % [player_score, opponent_score])
	else:
		_log(state, "Раунд за соперником, %s:%s." % [player_score, opponent_score])
	if winner != "tie" and state[winner].faction == "north" and int(state[other(winner)].lives) > 0:
		var before: int = state[winner].deck.size()
		_draw(state, winner, 1)
		if state[winner].deck.size() < before:
			_log(state, "За победу дозор берёт карту." if winner == "player" else "Чужой дозор берёт карту за победу.")
	var dead := int(state.player.lives) <= 0 or int(state.opponent.lives) <= 0
	if dead:
		var match_winner := "tie"
		if not (int(state.player.lives) <= 0 and int(state.opponent.lives) <= 0):
			match_winner = "opponent" if int(state.player.lives) <= 0 else "player"
		state.phase = "match-end"
		state.matchWinner = match_winner
		state.stayed = null
		return
	_pick_stay(state)
	state.phase = "round-end"
	state.matchWinner = null


static func _pick_stay(state: Dictionary) -> void:
	var pool: Array = []
	for side in SIDES:
		if state[side].faction != "pack":
			continue
		for row in Catalog.ROWS:
			for card in state.rows[side][row].cards:
				if card.owner == side and Catalog.is_reviveable(Catalog.def_of(card.defId)):
					pool.append({"side": side, "row": row, "card": card})
	if pool.is_empty():
		state.stayed = null
		return
	var value := _roll(state)
	state.stayed = pool[int(value * float(pool.size()))]


static func _sweep(state: Dictionary) -> void:
	var keep = state.stayed
	var rows := _empty_rows()
	for side in SIDES:
		for row in Catalog.ROWS:
			for card in state.rows[side][row].cards:
				var stays: bool = keep != null and card.instanceId == keep.card.instanceId and keep.side == side and keep.row == row
				if stays:
					var kept: Dictionary = card.duplicate(true)
					kept.linger = true
					rows[side][row].cards.append(kept)
				else:
					_to_discard(state, card.owner, card)
	state.rows = rows
	state.weather = {"field": false, "siege": false}
	state.stayed = null


static func _continue_match(state: Dictionary) -> bool:
	if state.phase != "round-end":
		return false
	var stayed = state.stayed
	_sweep(state)
	state.round = int(state.round) + 1
	state.phase = "play"
	state.pending = null
	state.lastPlay = null
	if stayed != null:
		_log(state, "%s остаётся на поле." % Catalog.def_of(stayed.card.defId).name)
	if state.player.faction == "forest":
		state.phase = "choose-starter"
		state.turn = "player"
		return true
	var last = state.recap.back() if state.recap.size() > 0 else null
	var starter := "player"
	if last != null and last.winner == "opponent":
		starter = "opponent"
	if state.opponent.faction == "forest":
		starter = _forest_starter(state, "opponent")
	state.turn = starter
	_auto_pass(state, starter)
	return true


static func _commit(state: Dictionary, actor: String, card: Dictionary, row: String) -> void:
	var card_def := Catalog.def_of(card.defId)
	state.pending = null
	state.lastPlay = {"side": actor, "defId": card.defId}
	var who := _label(state, actor)
	if Catalog.on(card_def.get("weather", false)):
		_apply_weather(state, str(card_def.weather))
		_to_discard(state, actor, card)
		var weather_line := "Вёдро снимает погоду." if card_def.weather == "clear" else "%s ложится на %s." % [card_def.name, Catalog.ROW_NAME[card_def.weather]]
		_log(state, weather_line)
		_finish(state, actor)
		return
	if card_def.get("scorch", false):
		_to_discard(state, actor, card)
		var names: Array = _apply_scorch(state)
		var line := "Кара не находит цели."
		if names.size() > 0:
			line = "Кара забирает: %s." % ", ".join(names)
		_log(state, line)
		_finish(state, actor)
		return
	if card_def.get("horn", false):
		if row == "":
			return
		_set_horn(state, actor, row)
		_to_discard(state, actor, card)
		_log(state, "%s: рог на ряд «%s»." % [who, Catalog.ROW_NAME[row]])
		_finish(state, actor)
		return
	if card_def.get("decoy", false) or (card_def.row == "special" and row == "" and not Catalog.on(card_def.get("weather", false)) and not card_def.get("scorch", false)):
		return
	var destination := other(actor) if card_def.get("spy", false) else actor
	var dest_row := row if card_def.get("agile", false) else str(card_def.row)
	if dest_row != "field" and dest_row != "siege":
		return
	_place(state, destination, dest_row, card)
	if actor == "player":
		_log(state, "Вы кладёте «%s»." % card_def.name)
	else:
		_log(state, "%s кладёт «%s»." % [who, card_def.name])
	var muster := str(card_def.get("muster", ""))
	if muster != "":
		var arriving := 0
		for item in state[actor].deck:
			if str(Catalog.def_of(item.defId).get("muster", "")) == muster:
				arriving += 1
		_pull_muster(state, actor, muster, dest_row if card_def.get("agile", false) else "")
		if arriving:
			_log(state, "Из колоды выходит ещё %s." % arriving)
	if card_def.get("spy", false):
		_draw(state, actor, 2)
	if card_def.get("medic", false) and not revive_options(state, actor).is_empty():
		state.pending = {"kind": "medic"}
		return
	_finish(state, actor)


static func _find(cards: Array, instance_id: String):
	for card in cards:
		if card.instanceId == instance_id:
			return card
	return null


static func _without(cards: Array, instance_id: String) -> Array:
	var out: Array = []
	for card in cards:
		if card.instanceId != instance_id:
			out.append(card)
	return out


static func _play(state: Dictionary, actor: String, instance_id: String) -> bool:
	var card = _find(state[actor].hand, instance_id)
	if card == null:
		return false
	var card_def: Dictionary = Catalog.def_of(card.defId)
	if card_def.get("decoy", false) and decoy_targets(state, actor).is_empty():
		return false
	state[actor].hand = _without(state[actor].hand, instance_id)
	if card_def.get("horn", false):
		state.pending = {"kind": "horn", "card": card}
		return true
	if card_def.get("decoy", false):
		state.pending = {"kind": "decoy", "card": card}
		return true
	if card_def.row == "special":
		_commit(state, actor, card, "")
	else:
		_commit(state, actor, card, str(card_def.row))
	return true


static func _find_on_side(state: Dictionary, side: String, instance_id: String):
	for row in Catalog.ROWS:
		var card = _find(state.rows[side][row].cards, instance_id)
		if card != null:
			return {"row": row, "card": card}
	return null


static func _resolve_decoy(state: Dictionary, actor: String, instance_id: String) -> bool:
	var pending = state.pending
	if pending == null or pending.kind != "decoy":
		return false
	var located = _find_on_side(state, actor, instance_id)
	if located == null or located.card.owner != actor or not Catalog.is_reviveable(Catalog.def_of(located.card.defId)):
		return false
	_remove_from_row(state, actor, located.row, instance_id)
	state.pending = null
	state[actor].hand.append(_strip(located.card))
	_place(state, actor, located.row, pending.card)
	_log(state, "%s прячет «%s» под плащ." % [_label(state, actor), Catalog.def_of(located.card.defId).name])
	_finish(state, actor)
	return true


static func _resolve_from_discard(state: Dictionary, actor: String, instance_id: String, leader: bool) -> bool:
	var card = _find(state[actor].discard, instance_id)
	if card == null or not Catalog.is_reviveable(Catalog.def_of(card.defId)):
		return false
	var card_def: Dictionary = Catalog.def_of(card.defId)
	state.pending = null
	if leader:
		state[actor].leaderUsed = true
	state[actor].discard = _without(state[actor].discard, instance_id)
	_commit(state, actor, card, str(card_def.row))
	return true


static func _resolve_edict(state: Dictionary, actor: String, instance_id: String) -> bool:
	var foe := other(actor)
	var card = _find(state[foe].discard, instance_id)
	if card == null or not Catalog.is_reviveable(Catalog.def_of(card.defId)):
		return false
	var taken := _strip(card)
	taken.owner = actor
	state.pending = null
	state[foe].discard = _without(state[foe].discard, instance_id)
	state[actor].leaderUsed = true
	state[actor].hand.append(taken)
	_log(state, "%s забирает из чужого сброса «%s»." % [_label(state, actor), Catalog.def_of(card.defId).name])
	_finish(state, actor)
	return true


static func _pick_row(state: Dictionary, actor: String, row: String) -> bool:
	var pending = state.pending
	if pending == null:
		return false
	if pending.kind == "agile" and row == "field":
		var card = pending.card
		state.pending = null
		_commit(state, actor, card, row)
		return true
	if pending.kind == "horn" and Catalog.ROWS.has(row):
		var card = pending.card
		state.pending = null
		_commit(state, actor, card, row)
		return true
	if pending.kind == "leader-horn" and Catalog.ROWS.has(row) and not state.rows[actor][row].horn:
		_set_horn(state, actor, row)
		state.pending = null
		state[actor].leaderUsed = true
		_log(state, "%s поднимает рог: %s." % [_label(state, actor), Catalog.ROW_NAME[row]])
		_finish(state, actor)
		return true
	return false


static func _start_leader(state: Dictionary, actor: String) -> bool:
	if not leader_available(state, actor):
		return false
	var leader := Catalog.leader_by_id(state[actor].leaderId)
	if leader.kind == "clear":
		state.weather = {"field": false, "siege": false}
		state[actor].leaderUsed = true
		_log(state, "%s снимает погоду." % _label(state, actor))
		_finish(state, actor)
		return true
	if leader.kind == "spy":
		var card = null
		for item in state[actor].deck:
			if Catalog.def_of(item.defId).get("spy", false):
				card = item
				break
		if card == null:
			return false
		state[actor].leaderUsed = true
		state[actor].deck = _without(state[actor].deck, card.instanceId)
		_commit(state, actor, card, str(Catalog.def_of(card.defId).row))
		return true
	var kind := ""
	match str(leader.kind):
		"horn":
			kind = "leader-horn"
		"weather":
			kind = "leader-weather"
		"muster":
			kind = "leader-muster"
		"edict":
			kind = "leader-edict"
		"revive":
			kind = "leader-revive"
		_:
			kind = ""
	if kind == "":
		return false
	state.pending = {"kind": kind}
	return true


static func _cancel(state: Dictionary, actor: String) -> bool:
	var pending = state.pending
	if pending == null:
		return false
	var kind := str(pending.kind)
	if kind == "medic":
		state.pending = null
		_finish(state, actor)
		return true
	if kind == "agile" and str(pending.get("origin", "")) == "discard":
		state.pending = null
		state[actor].discard.append(_strip(pending.card))
		_finish(state, actor)
		return true
	if kind == "agile" or kind == "horn" or kind == "decoy":
		state.pending = null
		state[actor].hand.append(_strip(pending.card))
		return true
	state.pending = null
	return true


static func _replace_cards(state: Dictionary, side: String, ids: Array) -> void:
	if ids.is_empty():
		return
	var moving: Array = []
	var stay: Array = []
	for card in state[side].hand:
		if ids.has(card.instanceId):
			moving.append(card)
		else:
			stay.append(card)
	if moving.is_empty():
		return
	var deck: Array = state[side].deck
	var take: int = mini(moving.size(), deck.size())
	var drawn: Array = deck.slice(0, take)
	var rest: Array = deck.slice(take)
	rest.append_array(moving)
	var hand: Array = stay.duplicate()
	hand.append_array(drawn)
	state[side].hand = hand
	state[side].deck = _shuffle(state, rest)


static func _ai_mulligan(state: Dictionary) -> void:
	var limit := mulligan_limit(state.opponent.leaderId)
	var ranked := _stable_sort(state.opponent.hand.duplicate(), func(a, b):
		return _keep_score(Catalog.def_of(a.defId)) < _keep_score(Catalog.def_of(b.defId))
	)
	var ids: Array = []
	for card in ranked:
		if _keep_score(Catalog.def_of(card.defId)) < 36:
			ids.append(card.instanceId)
			if ids.size() >= limit:
				break
	_replace_cards(state, "opponent", ids)


static func _confirm_mulligan(state: Dictionary) -> bool:
	_replace_cards(state, "player", state.mulligan)
	state.mulligan = []
	_ai_mulligan(state)
	_log(state, "Карты розданы.")
	if state.player.faction == "forest":
		state.phase = "choose-starter"
		state.turn = "player"
		return true
	var starter: String = _forest_starter(state, "opponent") if state.opponent.faction == "forest" else str(state.opening)
	state.phase = "play"
	state.turn = starter
	_auto_pass(state, starter)
	return true


static func _toggle_mulligan(state: Dictionary, instance_id: String) -> bool:
	if _find(state.player.hand, instance_id) == null:
		return false
	var ids: Array = state.mulligan
	if ids.has(instance_id):
		state.mulligan = ids.filter(func(id): return id != instance_id)
		return true
	if ids.size() >= mulligan_limit(state.player.leaderId):
		return false
	ids.append(instance_id)
	return true


static func _build_deck(state: Dictionary, side: String) -> void:
	Catalog._ensure()
	var cards: Array = []
	for id in Catalog.DECKS[state[side].faction]:
		cards.append(_mint(state, id, side))
	var shuffled := _shuffle(state, cards)
	state[side].hand = _sort_hand(shuffled.slice(0, 10))
	state[side].deck = shuffled.slice(10)
	state[side].discard = []


static func create_match(faction: String, leader_id: String, seed: int) -> Dictionary:
	Catalog._ensure()
	var own := Catalog.leaders_of(faction)
	var leader: String = own[0].id
	for item in own:
		if item.id == leader_id:
			leader = leader_id
			break
	var state := _base(to_uint32(seed))
	var foe_roll := _roll(state)
	var pool: Array = []
	for item in Catalog.FACTION_IDS:
		if item != faction:
			pool.append(item)
	var foe_faction: String = pool[int(foe_roll * float(pool.size()))]
	var foe_leaders := Catalog.leaders_of(foe_faction)
	var leader_roll := _roll(state)
	var foe_leader: String = foe_leaders[int(leader_roll * float(foe_leaders.size()))].id
	var coin := _roll(state)
	state.phase = "mulligan"
	state.opening = "player" if coin < 0.5 else "opponent"
	state.player = _blank(faction, leader)
	state.opponent = _blank(foe_faction, foe_leader)
	state.rows = _empty_rows()
	state.log = []
	_build_deck(state, "player")
	_build_deck(state, "opponent")
	_log(state, "%s против %s." % [Catalog.FACTIONS[faction].name, Catalog.FACTIONS[foe_faction].name])
	state.seq = 1
	return state


static func _dispatch(state: Dictionary, actor: String, action: Dictionary) -> bool:
	var type := str(action.get("type", ""))
	if type == "resign":
		if actor != "player" or state.phase == "match-end":
			return false
		state.phase = "match-end"
		state.matchWinner = "opponent"
		state.pending = null
		_log(state, "Вы сворачиваете знамя.")
		return true
	if type == "toggle-mulligan":
		if actor != "player" or state.phase != "mulligan":
			return false
		return _toggle_mulligan(state, str(action.get("instanceId", "")))
	if type == "confirm-mulligan":
		if actor != "player" or state.phase != "mulligan":
			return false
		return _confirm_mulligan(state)
	if type == "choose-starter":
		if actor != "player" or state.phase != "choose-starter" or state.player.faction != "forest":
			return false
		var starter := str(action.get("starter", "player"))
		state.phase = "play"
		state.turn = starter
		_log(state, "Вы ходите первым." if starter == "player" else "Первым ходит соперник.")
		_auto_pass(state, starter)
		return true
	if type == "continue":
		if actor != "player":
			return false
		return _continue_match(state)
	if state.phase != "play" or state.turn != actor or state[actor].passed:
		return false
	match type:
		"pass":
			if state.pending != null:
				return false
			return _pass(state, actor)
		"cancel", "skip":
			return _cancel(state, actor)
		"play":
			if state.pending != null:
				return false
			return _play(state, actor, str(action.get("instanceId", "")))
		"leader":
			if state.pending != null:
				return false
			return _start_leader(state, actor)
		"pick-row":
			return _pick_row(state, actor, str(action.get("row", "")))
		"pick-card":
			if state.pending == null:
				return false
			var kind := str(state.pending.kind)
			if kind == "decoy":
				return _resolve_decoy(state, actor, str(action.get("instanceId", "")))
			if kind == "medic":
				return _resolve_from_discard(state, actor, str(action.get("instanceId", "")), false)
			if kind == "leader-revive":
				return _resolve_from_discard(state, actor, str(action.get("instanceId", "")), true)
			if kind == "leader-edict":
				return _resolve_edict(state, actor, str(action.get("instanceId", "")))
			return false
		"pick-weather":
			if state.pending == null or state.pending.kind != "leader-weather":
				return false
			var wanted := str(action.get("defId", ""))
			var card = null
			for item in state[actor].deck:
				if item.defId == wanted and Catalog.on(Catalog.def_of(item.defId).get("weather", false)):
					card = item
					break
			if card == null:
				return false
			state.pending = null
			state[actor].leaderUsed = true
			state[actor].deck = _without(state[actor].deck, card.instanceId)
			_commit(state, actor, card, "")
			return true
		"pick-muster":
			if state.pending == null or state.pending.kind != "leader-muster":
				return false
			var muster_id := str(action.get("musterId", ""))
			var count := 0
			for item in state[actor].deck:
				if str(Catalog.def_of(item.defId).get("muster", "")) == muster_id:
					count += 1
			if count == 0:
				return false
			state.pending = null
			state[actor].leaderUsed = true
			_pull_muster(state, actor, muster_id, "")
			_log(state, "%s зовёт стаю: %s." % [_label(state, actor), count])
			_finish(state, actor)
			return true
		_:
			return false


static func apply_action(state: Dictionary, actor: String, action: Dictionary) -> Dictionary:
	var draft: Dictionary = state.duplicate(true)
	if not _dispatch(draft, actor, action):
		return state
	draft.seq = int(state.seq) + 1
	return draft


static func give(state: Dictionary, side: String, zone: String, def_id: String, owner: String = "") -> Dictionary:
	var next: Dictionary = state.duplicate(true)
	var who := owner if owner != "" else side
	var card := _mint(next, def_id, who)
	if zone == "hand" or zone == "deck" or zone == "discard":
		next[side][zone].append(card)
		return next
	_place(next, side, zone, card)
	return next
