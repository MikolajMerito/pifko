-- Catalog expansion, batch 1 of 2: 30 films with categories, so Qdrant
-- Visualize can colour points by category and the API can filter on it.
-- Descriptions are original and thematic. Safe to run twice.

insert into public.items (title, year, description, category)
values
  ('Diuna', 2021, 'Syn arystokratycznej rodziny trafia na pustynną planetę pełną zdrad i przepowiedni. Epicka opowieść o władzy, zasobach i przeznaczeniu.', 'Sci-Fi'),
  ('Mad Max: Na drodze gniewu', 2015, 'Uciekinierka w zniszczonym świecie przemierza pustynię z grupą kobiet. Nieprzerwana jazda i walka o wolność.', 'Sci-Fi'),
  ('Ex Machina', 2014, 'Programista spędza tydzień z zaawansowanym androidem i jego twórcą. Kameralne science fiction o sztucznej inteligencji i manipulacji.', 'Sci-Fi'),
  ('Terminator 2: Dzień sądu', 1991, 'Maszyna z przyszłości ma ochronić młodego przywódcę buntu. Pościgi i dylematy o technologii, która wymyka się spod kontroli.', 'Sci-Fi'),
  ('2001: Odyseja kosmiczna', 1968, 'Misja w kierunku Jupitera zmaga się z milczącym monolitem i komputerem. Kontemplacyjne kino o ewolucji i tajemnicy kosmosu.', 'Sci-Fi'),
  ('Infiltracja', 2006, 'Policjant w szeregach mafii i mafijny agent w policji grają przeciw sobie. Napięty kryminał o podwójnych tożsamościach.', 'Kryminał'),
  ('Gorący pieniądz', 1995, 'Detektyw ściga profesjonalnych złodziei, którzy znają go lepiej niż ktokolwiek. Studium obsesji i rywalizacji po obu stronach prawa.', 'Kryminał'),
  ('Podejrzani', 1995, 'Grupa kryminalistów spotyka się na przesłuchaniu i opowiada o napadzie. Historia o tym, jak legenda zastępuje prawdę.', 'Kryminał'),
  ('Fargo', 1996, 'Seria pomyłek w małym miasteczku prowadzi do coraz większego chaosu. Czarna komedia kryminalna o zwykłych ludziach w niezwykłych sytuacjach.', 'Kryminał'),
  ('Shutter Island', 2010, 'Detektyw bada zaginięcie pacjentki na zamkniętej wyspie. Atmosfera paranoi i pytania o własną pamięć.', 'Thriller'),
  ('Zaginiona dziewczyna', 2014, 'Mąż poszukiwanej kobiety staje się głównym podejrzanym. Thriller o małżeństwie, kłamstwach i medialnym śledztwie.', 'Thriller'),
  ('American Psycho', 2000, 'Bankier z Wall Street prowadzi podwójne życie mordercy. Satyra na konsumpcjonizm, narcyzm i pozorną perfekcję.', 'Thriller'),
  ('Mulholland Drive', 2001, 'Aspirująca aktorka pomaga kobiecie bez pamięci odkryć jej przeszłość. Oniryczny thriller o tożsamości i marzeniach.', 'Thriller'),
  ('Życie jest piękne', 1997, 'Ojciec próbuje uchronić syna przed koszmarem obozu, zamieniając wszystko w grę. Opowieść o miłości i wytrwaniu.', 'Dramat'),
  ('Spotlight', 2015, 'Dziennikarze badają ukrywane przez lata nadużycia w instytucjach. Spokojny, metodyczny dramat o dziennikarstwie i odpowiedzialności.', 'Dramat'),
  ('The Social Network', 2010, 'Student tworzy serwis, który zmienia relacje między ludźmi, i traci przyjaciół. Historia o ambicji i samotności.', 'Dramat'),
  ('Roma', 2018, 'Opiekunka w meksykańskiej rodzinie przeżywa rok kryzysów. Czarno-biały film o pracy, klasie i czułości.', 'Dramat'),
  ('WALL·E', 2008, 'Ostatni robot sprzątający opuszczoną Ziemię zakochuje się w nowym modelu. Małomówna animacja o nadziei i środowisku.', 'Animacja'),
  ('Ratatuj', 2007, 'Szczur marzy o zostaniu szefem kuchni w Paryżu. Animacja o talencie i odwadze bycia sobą.', 'Animacja'),
  ('Gdzie jest Nemo?', 2003, 'Ryba-ojciec przemierza ocean w poszukiwaniu zaginionego syna. Podwodna przygoda o miłości i odpuszczaniu.', 'Animacja'),
  ('Up', 2009, 'Wdowiec wyrusza balonem w podróż marzeń i zyskuje niechcianego towarzysza. Wzruszająca animacja o żałobie i przyjaźni.', 'Animacja'),
  ('Piraci z Karaibów: Klątwa Czarnej Perły', 2003, 'Kowal i ekscentryczny kapitan ruszają za przeklętym statkiem. Przygodowa opowieść o honorze, zdradzie i niewolniczej lojalności.', 'Fantasy'),
  ('Hobbit: Niezwykła podróż', 2012, 'Nieśmiały hobbit dołącza do kompanii krasnoludów, by odzyskać ich dom. Przygoda o odwadze i lojalności.', 'Fantasy'),
  ('Labirynt Fauna', 2006, 'Dziewczyna trafia do podziemnego świata pełnego przeszkód. Mroczna baśń o dorastaniu i wyborach.', 'Fantasy'),
  ('Nietykalni', 2011, 'Sparaliżowany arystokrata zatrudnia nieoczywistego opiekuna z przedmieścia. Komedia o przyjaźni, która przekracza klasy.', 'Komedia'),
  ('Grand Budapest Hotel', 2014, 'Legendarny konsjerż hotelu wikła się w kradzież obrazu i spisek. Szybka, elegancka komedia o elegancji i przypadku.', 'Komedia'),
  ('Głupi i głupszy', 1994, 'Dwóch nieudaczników jedzie przez kraj z walizką pełną pieniędzy. Absurdalna komedia o przyjaźni i naiwności.', 'Komedia'),
  ('Obcy: Ósmy pasażer Nostromo', 1979, 'Załoga statku handlowego zabiera na pokład nieznany organizm. Kosmiczny horror o izolacji i strachu przed nieznanym.', 'Horror'),
  ('Coś', 1982, 'Badacze na Antarktydzie nie wiedzą, kto jest już kimś innym. Horror o paranoi i wzajemnym zaufaniu.', 'Horror'),
  ('Casablanca', 1942, 'Właściciel baru w okupowanym mieście spotyka dawną miłość. Klasyczna opowieść o poświęceniu i wyborze.', 'Romans')
on conflict (title, year) do nothing;
