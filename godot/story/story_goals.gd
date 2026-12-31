class_name StoryGoals
extends RefCounted
## The objective line of the HUD and the list of open side quests.


## Side quests that were started but not finished. The stream in Act III is the point of no return.
static func unfinished(f: Dictionary) -> Array[String]:
	var open: Array[String] = []
	# After the Kartofel trick Rysiek is gone, but the card still waits for its service in the capsule.
	if f.gpuQuestStarted and not f.gpuQuestCompleted and (f.gpuAcquired or not f.rysiekClosed):
		open.append("Relikt 1080 Ti")
	if f.fifiQuestStarted and not f.fifiQuestCompleted:
		open.append("Echa z 2020")
	if f.redPixelQuestStarted and not f.redPixelCompleted:
		open.append("Czerwony Piksel Sąsiada 4B")
	if f.shedQuestStarted and not f.cyberMilkObtained:
		open.append("Biały Szum")
	if f.kartofelQuestStarted and not f.kartofelQuestCompleted:
		open.append("Kartofel Pauliny")
	if DanekQuest.is_active(f):
		open.append("Minority Control")
	return open


static func current(act: int, map_id: String, f: Dictionary) -> String:
	var goal := _local(act, map_id, f)
	# In Act I a side quest's hint must not hide the one job that moves the story on.
	if act == 1 and f.tookJacket and not f.routerFixed:
		var low := goal.to_lower()
		if not ("router" in low or "piwnic" in low or "skrzynkę rozdzielcz" in low or "skrzynki rozdzielcz" in low):
			return goal + " · Główne: przepnij router w Piwnicy"
	return goal


static func _after_stream(f: Dictionary) -> String:
	if not f.kondzioDebriefed:
		return "Po transmisji — Rozlicz się z Hologramem Kondzia na prywatnym kanale"
	var optional := "" if f.witekPinged else "obejrzyj powtórkę na Kamerze, "
	return "Po transmisji — %sprzeczytaj wiadomości na Terminalu, potem wyjdź Drzwiami kapsuły i zejdź z Flagerem na -2" % optional


static func _local(act: int, map_id: String, f: Dictionary) -> String:
	if act == 3 and f.streamDone:
		return _after_stream(f)
	var danek := DanekQuest.objective(map_id, f, act)
	var gpu_wanted: bool = f.gpuQuestStarted and not f.gpuAcquired and not f.rysiekClosed
	var fifi_wanted: bool = f.fifiQuestStarted and not f.fifiDriveFound
	var crate_wanted: bool = f.kartofelQuestStarted and not f.kartofelQuestCompleted and not f.paulinaCrateOpened
	match map_id:
		"danek_den":
			return danek if danek else "Dziupla Danka — Wróć drzwiami do Piwnicy"
		"shed":
			if not f.cyberMilkObtained:
				return "Szopa przy ulicy („Biały Szum”) — Zdobądź porcję Cyber-Mleka od Cyber-Kozy (hakowanie, karmienie lub siła)"
			return danek if danek else "Szopa przy ulicy — Wróć drzwiami na Ulicę przed CyberBlokiem 4"
		"alley":
			if gpu_wanted:
				return "Zaułek za CyberBlokiem 4 — Podejdź do Kramu „BGA” Ryśka w głębi zaułka („Relikt 1080 Ti”)"
			if fifi_wanted:
				return "Zaułek za CyberBlokiem 4 — Zbadaj Stary Paczkomat „InPost-2026” (Skrytka 404) przy kontenerze"
			if crate_wanted:
				return "Zaułek za CyberBlokiem 4 — Sprawdź Skrzynkę „Hydroponika – wersja beta” pod rurami (trop Pauliny)"
			return danek if danek else "Zaułek za CyberBlokiem 4 — Sprawdź Kram Ryśka, Paczkomat 404 i skrzynkę lub wróć przesmykiem na Ulicę"
		"street":
			if gpu_wanted:
				return "Ulica przed CyberBlokiem 4 — Wejdź wschodnim przejściem do Zaułka do Kramu „BGA” Ryśka („Relikt 1080 Ti”)"
			if fifi_wanted:
				return "Ulica przed CyberBlokiem 4 — Wejdź wschodnim przejściem do Zaułka do Starego Paczkomatu „InPost-2026” (Skrytka 404)"
			if crate_wanted:
				return "Ulica przed CyberBlokiem 4 — Wejdź wschodnim przejściem do Zaułka (skrzynka Pauliny) lub sprawdź Szopę z Cyber-Kozą"
			if f.redPixelQuestStarted and not f.redPixelCompleted and not f.redPixelResistorFound and not f.redPixelHostsDumped:
				return "Ulica przed CyberBlokiem 4 („Czerwony Piksel”) — Przeszukaj worki e-odpadów (opornik 470 Ω) lub skrzynkę sieciową (hosts.alfablok)"
			if f.shedQuestStarted and not f.cyberMilkObtained:
				return "Ulica przed CyberBlokiem 4 — Wejdź do Szopy przy transformatorze („Biały Szum”) lub porozmawiaj z Melcią" \
						if f.shedDoorOpen else "Ulica przed CyberBlokiem 4 — Zbadaj krzywą Szopę przy stacji transformatorowej („Biały Szum”)"
			if danek:
				return danek
			if f.melciState == "unmet":
				return "Ulica przed CyberBlokiem 4 — Zagadaj do Myszki Melci pod latarnią, sprawdź Szopę lub wschodnie przejście do Zaułka"
			return "Ulica przed CyberBlokiem 4 — Wróć drzwiami wejściowymi do CyberBloku 4 lub zajrzyj do Zaułka"
	if f.redPixelQuestStarted and not f.redPixelCompleted and (map_id == "corridor" or (map_id == "basement" and f.routerFixed)):
		if f.redPixelResistorFound or f.redPixelHostsDumped:
			return "Czerwony Piksel Sąsiada 4B — Wróć do Sąsiada 4B na Korytarzu i napraw jego wizjer"
		if map_id == "basement":
			return "Czerwony Piksel — Zgraj plik hosts.alfablok z routera w Piwnicy lub wyjdź na Ulicę po opornik 470 Ω"
		return "Czerwony Piksel Sąsiada 4B — Zdobądź opornik 470 Ω (Ulica) / hosts.alfablok (Piwnica lub Ulica) albo rozwiąż sprawę od razu u Sąsiada"
	if map_id == "capsule":
		if f.fifiDriveFound and not f.fifiQuestCompleted:
			return "Echa z 2020 — Podejdź do terminala w kapsule i odszyfruj dysk Fifiego offline"
		if f.gpuAcquired and not f.gpuQuestCompleted:
			return "Relikt 1080 Ti — Podejdź do terminala w kapsule, przeserwisuj GTX 1080 Ti i zdecyduj o jej losie"
	# On Level -2 the side quest speaks up only once the act's own errand there is done.
	if danek and (act != 1 or f.routerFixed):
		return danek
	match act:
		1:
			return _act_1(map_id, f)
		2:
			return _act_2(f)
		3:
			return "Godzina 20:00 — Ulepsz sprzęt na Neo-Vinted i kliknij Kamerę na biurku"
		4:
			if not f.thermalCrisisActive:
				return "Podejdź do Głównej Konsoli i uruchom test Archiwum: WITEK"
			if f.bossDefeated:
				return "Rozstrzygnij losy Rdzenia Sieci"
			return "Podejdź do Stanowiska Flagera i przejmij kontrolę nad siatką" if f.serverCooled \
					else "Podejdź do Stanowiska Flagera (lub odpal Zawór Azotu po lewej)"
	return "Akt V: Cisza Radiowa — Porozmawiaj z Flagerem przy wygaszonym stanowisku w Serwerowni"


static func _act_1(map_id: String, f: Dictionary) -> String:
	if not f.tookJacket:
		return "Zabierz kurtkę i sprzęt z kapsuły (zbadaj też kratkę, karton DDR4 lub terminal)"
	if not f.routerFixed:
		return {
			"capsule": "Wyjdź drzwiami na Korytarz Poziomu -2",
			"corridor": "Zejdź do Piwnicy — lub sprawdź Automat, Sąsiada 4B i Wyjście na Ulicę",
		}.get(map_id, "Podejdź do Skrzynki Rozdzielczej (i rozejrzyj się po Piwnicy)")
	if map_id != "capsule":
		return "Wróć do Kapsuły Sypialnej i skorzystaj z terminala"
	return "Użyj terminala: wystaw DDR4 na Neo-Vinted i wbij do lobby (PUBG)"


static func _act_2(f: Dictionary) -> String:
	if not f.logsInspected:
		return "Porozmawiaj z Hologramem Kondzia pośrodku kapsuły"
	if f.gpuQuestStarted and not f.gpuQuestCompleted:
		return "Wróć do terminala w kapsule, by przeserwisować GTX 1080 Ti („Relikt 1080 Ti”)" if f.gpuAcquired \
				else "Odwiedź Kram „BGA” Ryśka w Zaułku za CyberBlokiem 4 („Relikt 1080 Ti”) albo dokończ negocjacje z Kondziem"
	if f.fifiQuestStarted and not f.fifiQuestCompleted:
		return "Wróć do terminala w kapsule, by odszyfrować dysk Fifiego (albo dokończ rozmowę z Kondziem)" if f.fifiDriveFound \
				else "Sprawdź Skrytkę 404 w Paczkomacie w Zaułku za CyberBlokiem 4 („Echa z 2020”) albo dokończ negocjacje z Kondziem"
	var open := unfinished(f)
	if open:
		return "Otwarte wątki: %s — decyzja czeka przy Hologramie Kondzia w kapsule" % " · ".join(open)
	return "Dokończ negocjacje z Hologramem Kondzia pośrodku kapsuły"
