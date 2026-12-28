# Script de prezentare (≈5 minute) – Albatros, comenzi de la masă și de pe șezlong

> Pregătire: deschide `/demo` pe laptop (proiectat), telefonul cu camera pregătită, un tab cu
> "Demo Bar", unul cu "Demo Bucătărie" și unul cu "Demo Ospătar" (ferestre separate sau incognito).

**0:00 – Problema (30 s)**
„Vara, pe plajă, un ospătar face zeci de drumuri degeaba: ia comanda, aduce nota, se întoarce cu
restul. În restaurant, la ore de vârf, clienții așteaptă să fie văzuți. Albatros rezolvă asta: clientul
scanează un cod QR de pe masă sau de pe șezlong, comandă și plătește din telefon, iar barul și bucătăria
primesc instant exact ce au de pregătit.”

**0:30 – Clientul (1 min 30 s)**
Scanează QR-ul „Șezlong 24” de pe ecran cu telefonul.
„Fără aplicație de instalat. Meniul se deschide în română, cu poze, porții, alergeni și recomandări.
Observați că pe plajă nu apar preparatele care nu se pot servi acolo – disponibilitatea e pe zone.”
Adaugă o limonadă și o pizza, deschide coșul: „Sugestii de «Ai uitat ceva?», apoi plata: Apple Pay,
Google Pay, card online, numerar sau card la livrare. Pe plajă nu există «plătesc la final» – regulă
setată de restaurant.” Plătește cu Apple Pay (simulat). „Comanda apare doar după ce a fost salvată în
sistem – niciodată un «succes» fals. Clientul urmărește statusul în timp real: trimisă, confirmată, în
preparare, gata, în curs de livrare, livrată. Și poate chema ospătarul sau cere nota cu un buton.”

**2:00 – Personalul (1 min 30 s)**
Arată tab-ul Bar: „Barul vede doar limonada, cu sunet de notificare. Apasă «Începe prepararea» – pe
telefonul clientului statusul s-a schimbat instant.” Apasă „Totul gata”.
Tab Bucătărie: „Bucătăria vede doar pizza. Fiecare stație își lucrează sarcina ei, dar e aceeași comandă.”
Marchează gata. Tab Ospătar → Livrări: „Comanda e «Gata de livrare». Ospătarul sau livratorul o preia,
o duce la șezlong, o marchează livrată. Dacă e plată numerar, aici încasează și confirmă.”
„Bonul fiscal rămâne pe casa de marcat a restaurantului – aplicația doar ține evidența: «Nefiscalizată /
Fiscalizată manual», cine și când.”

**3:30 – Administrare restaurant (45 s)**
Deschide „Demo Administrare”: „Vânzări pe zile și ore, zone, metode de plată, top produse. Meniul se
editează aici: poze, prețuri, promoții, disponibilitate pe zone, stații. Locații: generează QR-uri și
etichete PDF «Scanează și comandă» pentru toate șezlongurile dintr-un click. Oprire de urgență a
comenzilor, program, personal cu roluri.”

**4:15 – Platforma (30 s)**
Deschide „Dashboard platformă”: „Sistemul e construit ca serviciu pentru mai multe restaurante. Fără
abonament, fără cost de instalare: comision 3 % din comenzile livrate și plătite, calculat și raportat
transparent, cu decontare lunară și export CSV. Platforma nu ține niciodată banii – plata merge direct
la restaurant.”

**4:45 – Închidere (15 s)**
„Toate datele din demo sunt ilustrative. Ce vedeți funcționează end-to-end pe un server real, cu teste
automate. Următorii pași pentru producție: integrarea procesatorului de plăți, domeniu dedicat și
etichetele QR tipărite. Întrebări?”

---

### Dacă apar întrebări frecvente

- **„Dacă cineva pozează QR-ul și comandă de acasă?”** – comenzile cu numerar pe plajă trec prin
  acceptarea ospătarului; pentru producție propunem QR rotativ sau PIN zilnic pe etichetă.
- **„Merge fără internet?”** – clientul vede un banner «offline» și nimic nu se pierde; comanda se
  trimite doar când există conexiune. Personalul primește din nou datele la reconectare.
- **„Câte comenzi suportă?”** – un singur server mic duce lejer o plajă întreagă; se poate scala.
