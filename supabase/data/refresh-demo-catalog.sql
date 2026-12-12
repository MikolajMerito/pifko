-- ShareMatch demo catalog refresh.
--
-- Run in the Supabase SQL Editor on an existing demo project, after
-- `npm --prefix backend run seed:listings` has created the five demo accounts
-- and the eight categories. A fresh project gets this data from the seed
-- itself; this file updates a project that already has the old demo listings.
--
-- What it does:
--   1. updates listings whose title is still the old one (matched per owner),
--   2. adds listings that do not exist yet,
--   3. leaves the owner's status (available/unavailable/archived) untouched.
--
-- Safe to run more than once. It does not touch Qdrant: afterwards run
-- `npm --prefix backend run sync:listings`.
--
-- Generated from backend/scripts/catalog.js. Do not edit by hand; run
-- `npm --prefix backend run catalog:sql` instead.

begin;

drop table if exists pg_temp.catalog_seed;
create temp table catalog_seed (
  owner_email    text           not null,
  category       text           not null,
  type           text           not null,
  title          text           not null,
  previous_title text,
  description    text           not null,
  price          numeric(10, 2) not null,
  price_unit     text           not null,
  city           text           not null
) on commit drop;

insert into catalog_seed
  (owner_email, category, type, title, previous_title, description, price, price_unit, city)
values
  ('anna@example.com', 'Narzędzia', 'item', 'Wiertarka udarowa 800 W', 'Wiertarka udarowa', 'Wiertarka udarowa 800 W z uchwytem SDS-Plus. W walizce wiertła do betonu 6–12 mm, dłuta i wkrętaki. Do montażu półek, karniszy i kołków w betonie.', 25.00, 'day', 'Gdańsk'),
  ('anna@example.com', 'Narzędzia', 'item', 'Myjka ciśnieniowa 130 bar', 'Myjka ciśnieniowa', 'Myjka 130 bar z wężem 8 m i dwiema dyszami do tarasu i kostki. Zbiornik na detergent i długi kabel. Najlepsza na wiosenne porządki.', 40.00, 'day', 'Gdańsk'),
  ('anna@example.com', 'Narzędzia', 'item', 'Drabina aluminiowa 3 m', null, 'Składana drabina 3 m, osiem szczebli, obciążenie do 150 kg. Antypoślizgowe stopy i zaczepy. Do malowania, mycia okien i prac w ogrodzie.', 15.00, 'day', 'Gdańsk'),
  ('marek@example.com', 'Narzędzia', 'item', 'Szlifierka kątowa 125 mm', 'Szlifierka kątowa', 'Szlifierka 125 mm, 900 W, z tarczami do metalu i betonu oraz osłoną. Do cięcia profili, rur i usuwania starych spoin.', 20.00, 'day', 'Gdańsk'),
  ('marek@example.com', 'Narzędzia', 'item', 'Piła tarczowa 1400 W', 'Piła elektryczna', 'Piła tarczowa 1400 W z prowadnicą 1 m. Tarcza do drewna i brzeszczot do paneli. Do desek, podłóg i prostych mebli.', 30.00, 'day', 'Gdańsk'),
  ('julia@example.com', 'Narzędzia', 'item', 'Odkurzacz budowlany 30 l', 'Odkurzacz budowlany', 'Odkurzacz 30 l do pyłu, gruzu i wody, 1400 W. W zestawie wąż 3 m, rura i ssawki. Niezbędny po remoncie i wierceniu w betonie.', 35.00, 'day', 'Gdynia'),
  ('piotr@example.com', 'Narzędzia', 'item', 'Młotowiertarka SDS-Plus', null, 'Młotowiertarka SDS-Plus 1050 W z trybem kucia. Wiertła 8–16 mm i dłuto w zestawie. Do ciężkich otworów w betonie i usuwania glazury.', 35.00, 'day', 'Sopot'),
  ('karolina@example.com', 'Narzędzia', 'item', 'Kompresor z pistolełem', null, 'Kompresor 50 l z pistolełem lakierniczym i wężem 10 m. Do malowania mebli, pompowania kół i przedmuchiwania. Pracuje cicho jak na swoją klasę.', 45.00, 'day', 'Gdynia'),
  ('anna@example.com', 'Narzędzia', 'item', 'Walizka kluczy i bitów', null, 'Walizka z kluczami płasko-ocznymi 6–24 mm, nasadkami i bitami. Do roweru, mebli i drobnych napraw. Wszystko posegregowane, nic nie ginie.', 15.00, 'day', 'Gdańsk'),
  ('marek@example.com', 'Narzędzia', 'item', 'Poziomica laserowa', null, 'Poziomica laserowa z rzutem poziomym i pionowym, zasięg 15 m. Statyw i baterie w zestawie. Do wieszania szafek, płytek i obrazów.', 18.00, 'day', 'Gdańsk'),
  ('anna@example.com', 'Ogród', 'item', 'Kosiarka elektryczna 1200 W', 'Kosiarka elektryczna', 'Kosiarka 1200 W z koszem 35 l, wysokość cięcia 25–65 mm. Składana rączka, lekka. Do trawnika do 400 m².', 30.00, 'day', 'Gdańsk'),
  ('anna@example.com', 'Ogród', 'item', 'Podkaszarka do trawy', null, 'Podkaszarka z żyłką 500 W i obrotową głowicą. Do krawędzi przy płocie, murkach i wokół drzew, gdzie kosiarka nie dojedzie.', 20.00, 'day', 'Gdańsk'),
  ('marek@example.com', 'Ogród', 'item', 'Nożyce do żywopłotu 600 W', 'Nożyce do żywopłotu', 'Elektryczne nożyce 600 W z nożem 55 cm. Lekkie, z osłoną i długim kablem. Do formowania żywopłotu i krzewów.', 18.00, 'day', 'Gdańsk'),
  ('marek@example.com', 'Ogród', 'item', 'Glebogryzarka 5,5 KM', 'Glebogryzarka', 'Glebogryzarka 5,5 KM o szerokości 45 cm. Do przekopywania grządek i przygotowania ziemi pod trawę lub warzywa. Paliwo w cenie.', 55.00, 'day', 'Gdańsk'),
  ('julia@example.com', 'Ogród', 'item', 'Opryskiwacz ogrodowy 10 l', 'Opryskiwacz ogrodowy', 'Opryskiwacz ciśnieniowy 10 l z lancą i regulowaną dyszą. Do drzew, krzewów i warzyw. Uszczelki sprawdzone, nie cieknie.', 10.00, 'day', 'Gdynia'),
  ('piotr@example.com', 'Ogród', 'item', 'Sekator i piła ogrodowa', null, 'Zestaw: sekator obejściowy, nożyce do gałęzi i składana piła. Do przycinania drzew i krzewów owocowych. Ostrza naostrzone.', 8.00, 'day', 'Sopot'),
  ('karolina@example.com', 'Ogród', 'item', 'Wąż ogrodowy 25 m', null, 'Wąż 25 m z bębnem i złączkami, odporny na UV. Do podlewania ogrodu i mycia kostki. Bęben ułatwia zwijanie.', 10.00, 'day', 'Gdynia'),
  ('julia@example.com', 'Ogród', 'item', 'Rozsypywarka do nawozu', null, 'Rozsypywarka 20 l z regulacją dawki. Do nawozu, wapna i piasku na trawnik. Lekka, na kółkach.', 15.00, 'day', 'Gdynia'),
  ('anna@example.com', 'Ogród', 'item', 'Agrowłóknina i paliki', null, 'Zwój agrowłókniny 1,6 × 10 m i paliki. Do osłony grządek i młodych roślin przed przymrozkami. Zwój można złożyć po sezonie.', 12.00, 'day', 'Gdańsk'),
  ('marek@example.com', 'Ogród', 'item', 'Taczka ogrodowa', null, 'Taczka z ocynkowaną skrzynią i pompowanym kołem. Do ziemi, trawy i gruzu. Stabilna na nierównym terenie.', 12.00, 'day', 'Gdańsk'),
  ('karolina@example.com', 'Kemping', 'item', 'Namiot 4-osobowy', null, 'Namiot kopułowy 4-osobowy z przedsionkiem i moskitierą. Wodoodporność 3000 mm, stelaż aluminiowy. Sprawdzony na kilku wyjazdach, suchy.', 35.00, 'day', 'Gdynia'),
  ('karolina@example.com', 'Kemping', 'item', 'Zestaw kempingowy dla dwóch', 'Zestaw kempingowy', 'Dwa śpiwory, dwie karimaty, kuchenka gazowa z kartuszem i naczynia. Wszystko w jednej torbie, gotowe do wyjazdu.', 30.00, 'day', 'Gdynia'),
  ('karolina@example.com', 'Kemping', 'item', 'Lodówka turystyczna 30 l', 'Lodówka turystyczna', 'Lodówka turystyczna 30 l, utrzymuje chłód do 24 h. Uchwyt do noszenia i kranik. Na plażę, biwak i długą trasę.', 15.00, 'day', 'Gdynia'),
  ('karolina@example.com', 'Kemping', 'item', 'Krzesła i stolik kempingowy', null, 'Dwa składane krzesła i stolik z laminowanym blatem. Lekki zestaw w pokrowcu. Na biwak, plażę i wieczór przy ognisku.', 12.00, 'day', 'Gdynia'),
  ('julia@example.com', 'Kemping', 'item', 'Lampa kempingowa LED', 'Lampa kempingowa', 'Lampa LED z akumulatorem, trzy tryby światła i czerwony tryb awaryjny. Ładowanie USB-C, do 20 h pracy. Do namiotu i na stół.', 8.00, 'day', 'Gdynia'),
  ('julia@example.com', 'Kemping', 'item', 'Powerbank turystyczny 20 000 mAh', 'Powerbank turystyczny', 'Powerbank 20 000 mAh z dwoma portami USB i USB-C. Naładuje telefon trzy razy. W zestawie kabel i etui.', 10.00, 'day', 'Gdynia'),
  ('piotr@example.com', 'Kemping', 'item', 'Kuchenka gazowa turystyczna', null, 'Kuchenka na kartusze z osłoną od wiatru i zapalarką. Kartusz w cenie. Do gotowania na biwaku i w ogrodzie.', 15.00, 'day', 'Sopot'),
  ('anna@example.com', 'Kemping', 'item', 'Materac samopompujący', null, 'Materac samopompujący 190 × 60 cm, grubość 5 cm. Worek transportowy i zestaw naprawczy. Do namiotu i na gościnę.', 12.00, 'day', 'Gdańsk'),
  ('marek@example.com', 'Kemping', 'item', 'Latarka czołowa 400 lm', null, 'Czołówka 400 lm z trybem czerwonym i regulacją kąta. Akumulator ładowany USB-C. Do wieczornych spacerów i prac w szafie.', 6.00, 'day', 'Gdańsk'),
  ('karolina@example.com', 'Kemping', 'item', 'Termos i menażki', null, 'Termos 1,5 l, dwie menażki i sztućce turystyczne. Utrzymuje temperaturę 12 h. Na wyjazd, plażę i do pracy.', 8.00, 'day', 'Gdynia'),
  ('piotr@example.com', 'Elektronika', 'item', 'Projektor Full HD', 'Projektor HD', 'Projektor 1080p, 3000 lm, HDMI i USB. W zestawie pilot, kabel HDMI 5 m i głośnik. Do kina domowego, wieczoru filmowego i prezentacji.', 60.00, 'day', 'Sopot'),
  ('piotr@example.com', 'Elektronika', 'item', 'Ekran projekcyjny 100 cali', null, 'Ekran 100 cali na statywie, rozwijany. Powierzchnia matowa, rama stabilna. Do filmów, slajdów i spotkań w ogrodzie.', 25.00, 'day', 'Sopot'),
  ('piotr@example.com', 'Elektronika', 'item', 'Mikrofon bezprzewodowy', null, 'Mikrofon UHF z odbiornikiem USB i statywem. Zasięg do 30 m, baterie w zestawie. Do prezentacji, konferencji i karaoke.', 20.00, 'day', 'Sopot'),
  ('marek@example.com', 'Elektronika', 'item', 'Aparat bezlusterkowy z obiektywem', 'Aparat fotograficzny', 'Aparat bezlusterkowy z obiektywem 15–45 mm, kartą 64 GB i torbą. Do zdjęć rodzinnych, wyjazdów i prostych sesji.', 50.00, 'day', 'Gdańsk'),
  ('marek@example.com', 'Elektronika', 'item', 'Kamera sportowa 4K', 'Kamera sportowa', 'Kamera 4K wodoodporna do 10 m, z uchwytem na kask i rower. Karta 64 GB i zapasowa bateria. Na SUP, kajak i rower.', 40.00, 'day', 'Gdańsk'),
  ('julia@example.com', 'Elektronika', 'item', 'Głośnik Bluetooth 30 W', 'Głośnik Bluetooth', 'Głośnik Bluetooth 30 W, odporny na zachlapanie, bateria do 12 h. Do ogrodu, plaży i pikniku. Ładowarka USB-C w zestawie.', 15.00, 'day', 'Gdynia'),
  ('anna@example.com', 'Elektronika', 'item', 'Konsola do gier z padami', null, 'Konsola z dwoma padami i pięcioma grami. HDMI i kabel zasilania w zestawie. Na wieczór z rodziną i imprezę.', 60.00, 'day', 'Gdańsk'),
  ('karolina@example.com', 'Elektronika', 'item', 'Rzutnik do slajdów', null, 'Projektor slajdów i kliszy z pilotem. Do pokazów rodzinnych i lekcji. W zestawie karuzela na 80 slajdów.', 30.00, 'day', 'Gdynia'),
  ('marek@example.com', 'Elektronika', 'item', 'Statyw fotograficzny 160 cm', null, 'Statyw aluminiowy 160 cm z poziomnicą i szybkozłączką. Do aparatu, telefonu i lampy. Torba w zestawie.', 12.00, 'day', 'Gdańsk'),
  ('piotr@example.com', 'Elektronika', 'item', 'Drukarka laserowa A4', null, 'Drukarka laserowa A4, USB i Wi-Fi, z kablem i starterem tonera. Do dokumentów, umów i prac semestralnych.', 40.00, 'day', 'Sopot'),
  ('anna@example.com', 'Sport', 'item', 'Zestaw do badmintona', null, 'Dwie rakiety, sześć lotek i siatka na stojakach. Na plażę, do ogrodu i na halę. Wszystko w pokrowcu.', 10.00, 'day', 'Gdańsk'),
  ('julia@example.com', 'Sport', 'item', 'Rower górski 27,5 cala', 'Rower górski', 'Rower górski 27,5 cala, rama M, 21 biegów, hamulce tarczowe. W zestawie pompka, zapięcie i kask. Po przeglądzie.', 45.00, 'day', 'Gdynia'),
  ('julia@example.com', 'Sport', 'item', 'Deska SUP z wiosłem', 'Deska SUP', 'Deska SUP 10''6 cala z wiosłem, kamizelką i pompką. Stabilna na jeziorze i w spokojnej zatoce. Worek transportowy.', 50.00, 'day', 'Gdynia'),
  ('marek@example.com', 'Sport', 'item', 'Narty z kijkami i butami', 'Narty z kijkami', 'Komplet nart 170 cm, kijki i buty 42. Po serwisie, w pokrowcu. Do przygotowania na sezon.', 60.00, 'day', 'Gdańsk'),
  ('piotr@example.com', 'Sport', 'item', 'Zestaw do tenisa', null, 'Dwie rakiety, tuba piłek i torba. Na kort osiedlowy i pierwsze lekcje. Naciąg sprawdzony.', 15.00, 'day', 'Sopot'),
  ('anna@example.com', 'Sport', 'item', 'Rolki i ochraniacze', null, 'Rolki rozmiar 42, kask i ochraniacze na kolana i łokcie. Kółka 80 mm, hamulec sprawdzony. Na ścieżkę i promenadę.', 20.00, 'day', 'Gdańsk'),
  ('karolina@example.com', 'Sport', 'item', 'Piłka do siatkówki i siatka', null, 'Piłka do siatkówki plażowej, siatka i naciągacze. Do plaży, ogrodu i parku. Wszystko w torbie.', 12.00, 'day', 'Gdynia'),
  ('piotr@example.com', 'Sport', 'item', 'Kajak dwuosobowy', null, 'Kajak dwuosobowy z wiosłami, kamizelkami i workiem wodoszczelnym. Stabilny, do jeziora i spokojnej rzeki. Wózek do transportu.', 90.00, 'day', 'Sopot'),
  ('marek@example.com', 'Sport', 'item', 'Hantle i mata do ćwiczeń', null, 'Zestaw hantli 2 × 10 kg, mata i gumy oporowe. Do treningu w domu i na świeżym powietrzu. Bez śladów zużycia.', 10.00, 'day', 'Gdańsk'),
  ('julia@example.com', 'Sport', 'item', 'Snowboard i buty', null, 'Snowboard 155 cm, buty 43 i torba. Po serwisie, krawędzie naostrzone. Na stok i wyjazd w góry.', 70.00, 'day', 'Gdynia'),
  ('piotr@example.com', 'Transport', 'item', 'Przyczepka bagażowa 500 kg', 'Przyczepka bagażowa', 'Przyczepka na hak, ładowność 500 kg, plandeka i siatka. Do przeprowadzki i większych zakupów. Oświetlenie sprawne.', 70.00, 'day', 'Sopot'),
  ('marek@example.com', 'Transport', 'item', 'Box dachowy 400 l', 'Box dachowy', 'Box dachowy 400 l, otwierany z dwóch stron, zamykany na klucz. Na walizki, narty i kaski. Uniwersalne uchwyty.', 30.00, 'day', 'Gdańsk'),
  ('piotr@example.com', 'Transport', 'item', 'Bagażnik rowerowy na hak', null, 'Bagażnik na dwa rowery, montowany na hak. Oświetlenie, uchwyt tablicy i zapięcie. Stabilny na trasie.', 25.00, 'day', 'Sopot'),
  ('marek@example.com', 'Transport', 'item', 'Wózek transportowy', null, 'Składany wózek z dużymi kołami, ładowność 80 kg. Do kartonów, mebli i pralek. Radzi sobie ze schodami.', 15.00, 'day', 'Gdańsk'),
  ('julia@example.com', 'Transport', 'item', 'Pasy i koce przeprowadzkowe', null, 'Komplet czterech pasów, dwóch koców i folii. Do zabezpieczenia mebli w samochodzie i przyczepie. Pasuje do każdej dostawczówki.', 10.00, 'day', 'Gdynia'),
  ('anna@example.com', 'Transport', 'item', 'Platforma na dach', null, 'Bagażnik dachowy z belkami i pasami, ładowność 75 kg. Do przewozu desek, drabiny i rur. Montaż na relingi.', 20.00, 'day', 'Gdańsk'),
  ('karolina@example.com', 'Transport', 'item', 'Lusterka do przyczepy', null, 'Para lusterek na przyczepę lub kampera, mocowane na przyssawkę. Szerokie pole widzenia. W etui.', 8.00, 'day', 'Gdynia'),
  ('piotr@example.com', 'Transport', 'item', 'Rampy najazdowe 1,5 m', null, 'Dwie rampy najazdowe 1,5 m, ładowność 250 kg każda. Do wózka, skutera i quada. Antypoślizgowa powierzchnia.', 20.00, 'day', 'Sopot'),
  ('marek@example.com', 'Transport', 'item', 'Skrzynia transportowa 120 l', null, 'Skrzynia 120 l z pokrywą i zamkiem, na bagażnik lub przyczepę. Uszczelka chroni przed deszczem. Do narzędzi i sprzętu.', 15.00, 'day', 'Gdańsk'),
  ('julia@example.com', 'Transport', 'item', 'Fotelik samochodowy i podkładka', null, 'Fotelik samochodowy 15–36 kg i podkładka. Czyste, nieużywane po wypadku. Instrukcja montażu w zestawie.', 12.00, 'day', 'Gdynia'),
  ('piotr@example.com', 'Imprezy', 'item', 'Nagłośnienie na imprezę', null, 'Dwie kolumny 12 cali, mikser, mikrofon i statywy. Do 80 osób, na urodziny i wesele. Kable i torby w zestawie.', 150.00, 'day', 'Gdańsk'),
  ('marek@example.com', 'Imprezy', 'item', 'Oświetlenie imprezowe LED', 'Oświetlenie imprezowe', 'Cztery reflektory LED, statywy i sterownik DMX. Kolorowe efekty do sali i ogrodu. Gotowe do podłączenia.', 60.00, 'day', 'Gdańsk'),
  ('marek@example.com', 'Imprezy', 'item', 'Zestaw karaoke', null, 'Mikrofony, wzmacniacz, ekran z tekstami i 200 piosenek. Na domową imprezę i urodziny. Podłączenie HDMI.', 80.00, 'day', 'Gdańsk'),
  ('julia@example.com', 'Imprezy', 'item', 'Fotobudka z rekwizytami', 'Fotobudka', 'Fotobudka z natychmiastowym wydrukiem, rekwizytami i tłem. Obsługa na miejscu, do 4 h. Na wesele i urodziny.', 200.00, 'fixed', 'Gdynia'),
  ('julia@example.com', 'Imprezy', 'item', 'Stoły i krzesła składane', null, 'Cztery stoły i 20 krzeseł składanych. Na ogród, salę i grilla. Łatwe w transporcie, czyste.', 70.00, 'day', 'Gdynia'),
  ('anna@example.com', 'Imprezy', 'item', 'Namiot imprezowy 3 × 6 m', null, 'Namiot 3 × 6 m z czterema ścianami i obciążnikami. Na urodziny, kiermasz i wesele w ogrodzie. Montaż we dwie osoby.', 120.00, 'day', 'Gdańsk'),
  ('karolina@example.com', 'Imprezy', 'item', 'Maszyna do baniek', null, 'Maszyna do baniek mydlanych z pilotem i płynem. Na urodziny i festyn. Zasięg kilku metrów, cicha.', 40.00, 'day', 'Gdynia'),
  ('piotr@example.com', 'Imprezy', 'item', 'Grill gazowy', null, 'Grill gazowy z butlą, pokrywą i dwoma palnikami. Na 10 osób. Czyszczony po każdym użyciu.', 60.00, 'day', 'Sopot'),
  ('marek@example.com', 'Imprezy', 'item', 'Chłodnia na napoje 200 l', null, 'Lodówka wystawowa 200 l na napoje i ciasto. Na imprezę i kiermasz. Zamykana, z regulacją temperatury.', 50.00, 'day', 'Gdańsk'),
  ('anna@example.com', 'Imprezy', 'item', 'Zestaw dekoracji rustic', null, 'Girlandy, lampki, obrusy i stojaki. Wystrój na urodziny i wesele w stylu rustic. Wszystko w skrzyni.', 30.00, 'day', 'Gdańsk'),
  ('anna@example.com', 'Usługi', 'service', 'Montaż mebli', null, 'Złożę szafy, komody, łóżka i meble kuchenne. Własne narzędzia, poziomica i śruby. Sprzątam po pracy.', 80.00, 'hour', 'Gdańsk'),
  ('anna@example.com', 'Usługi', 'service', 'Pomoc przy przeprowadzce', null, 'Pakowanie, wynoszenie i załadunek. Doświadczenie z ciężkimi meblami i wąskimi schodami. Mogę przyjechać z wózkiem.', 50.00, 'hour', 'Gdańsk'),
  ('piotr@example.com', 'Usługi', 'service', 'Naprawa roweru', null, 'Wymiana dętki, regulacja hamulców i przerzutek, przegląd napędu. Odbiór i dostawa na terenie Sopotu.', 60.00, 'fixed', 'Sopot'),
  ('piotr@example.com', 'Usługi', 'service', 'Prace w ogrodzie', null, 'Koszenie, przycinanie żywopłotu, grabienie i wywóz worków. Własny sprzęt. Terminy w weekendy.', 45.00, 'hour', 'Sopot'),
  ('karolina@example.com', 'Usługi', 'service', 'Konfiguracja komputera', null, 'Instalacja systemu, sterowników i programów, przeniesienie danych. Pomogę z drukarką, Wi-Fi i kopią zapasową.', 100.00, 'fixed', 'Gdynia'),
  ('karolina@example.com', 'Usługi', 'service', 'Sprzątanie tarasu', null, 'Doczyszczę taras, balkon i kostkę myjką ciśnieniową. Usunę mchy, plamy i zabrudzenia. Własny sprzęt i środki.', 120.00, 'fixed', 'Gdynia'),
  ('anna@example.com', 'Usługi', 'service', 'Drobne naprawy domowe', null, 'Wymiana kranu, montaż półek, uszczelnienie okien i cieknąca spłuczka. Przyjeżdżam z narzędziami i częściami.', 60.00, 'hour', 'Gdańsk'),
  ('julia@example.com', 'Usługi', 'service', 'Sesja fotograficzna', null, 'Zdjęcia rodzinne, portretowe i na uroczystości. Obróbka i link do galerii w cenie. Sesja do 90 minut.', 250.00, 'fixed', 'Gdynia'),
  ('julia@example.com', 'Usługi', 'service', 'Opieka nad zwierzętami', null, 'Spacery z psem i opieka nad kotem podczas wyjazdu. Zdjęcia i wiadomości każdego dnia. Doświadczenie z lękliwymi psami.', 35.00, 'hour', 'Gdynia'),
  ('karolina@example.com', 'Usługi', 'service', 'Sprzątanie mieszkania', null, 'Sprzątanie po remoncie i regularne porządki. Własny sprzęt, mycie okien i piekarnika. Bez zapachowych środków na życzenie.', 120.00, 'fixed', 'Gdynia');

update public.listings l
set category_id = c.id,
    type        = s.type,
    title       = s.title,
    description = s.description,
    price       = s.price,
    price_unit  = s.price_unit,
    city        = s.city
from catalog_seed s
join public.users u      on lower(u.email) = lower(s.owner_email)
join public.categories c on c.name = s.category
where l.owner_id = u.id
  and (l.title = s.title or l.title = s.previous_title);

insert into public.listings
  (owner_id, category_id, type, title, description, price, price_unit, city)
select u.id, c.id, s.type, s.title, s.description, s.price, s.price_unit, s.city
from catalog_seed s
join public.users u      on lower(u.email) = lower(s.owner_email)
join public.categories c on c.name = s.category
where not exists (
  select 1
  from public.listings l
  where l.owner_id = u.id
    and l.title = s.title
);

select
  (select count(*) from public.listings)                    as listings_total,
  (select count(*) from public.listings
    where status = 'available')                             as available_total,
  (select count(*) from catalog_seed)                       as catalog_rows;

commit;
