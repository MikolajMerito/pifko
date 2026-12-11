-- Catalog expansion, batch 2 of 2: another 30 films, bringing the catalog to
-- 100 items across 11 categories. Original descriptions. Safe to run twice.

insert into public.items (title, year, description, category)
values
  ('Kontakt', 1997, 'Naukowczyni odbiera sygnał z kosmosu i musi przekonać świat do podróży. Film o nauce, wierze i ciekawości.', 'Sci-Fi'),
  ('Rejon 9', 2009, 'Urzędnik przemienia się w obcego i szuka schronienia w obozie dla przybyszów. Historia o uprzedzeniach i odpowiedzialności.', 'Sci-Fi'),
  ('Her', 2013, 'Mężczyzna zakochuje się w systemie operacyjnym. Kameralna opowieść o samotności i relacjach w erze technologii.', 'Sci-Fi'),
  ('A.I. Sztuczna inteligencja', 2001, 'Robot-dziecko próbuje zdobyć miłość matki. Wzruszająca baśń o tęsknocie i człowieczeństwie.', 'Sci-Fi'),
  ('To nie jest kraj dla starych ludzi', 2007, 'Na miejscu strzelaniny zostaje walizka pieniędzy, a za właścicielem rusza morderca. Chłodny kryminał o losie i przemocy.', 'Kryminał'),
  ('Sicario', 2015, 'Agentka FBI dołącza do operacji przeciw kartelowi i poznaje reguły tej wojny. Napięty film o granicach prawa.', 'Kryminał'),
  ('Zodiac', 2007, 'Dziennikarz latami śledzi seryjnego mordercę i płaci za to cenę. Obsesyjne śledztwo o czasie i niepewności.', 'Thriller'),
  ('Wyrok śmierci', 2013, 'Ojciec porwanej dziewczyny szuka ją na własną rękę. Mroczny thriller o desperacji i moralnych granicach.', 'Thriller'),
  ('Prestiż', 2006, 'Dwóch iluzjonistów rywalizuje o najlepszy trik. Historia o obsesji, poświęceniu i cenie sekretu.', 'Thriller'),
  ('Manchester by the Sea', 2016, 'Mężczyzna wraca do rodzinnego miasta po śmierci brata. Spokojny dramat o żałobie i trudności przebaczenia sobie.', 'Dramat'),
  ('Amadeusz', 1984, 'Salieri opowiada o swoim genialnym rywalu i własnej zazdrości. Dramat o talencie i niesprawiedliwości losu.', 'Dramat'),
  ('12 lat niewolnictwa', 2013, 'Wolny człowiek zostaje sprzedany w niewolę i walczy o przetrwanie. Film o godności i systemie przemocy.', 'Dramat'),
  ('Boże Ciało', 2019, 'Były więzień udaje księdza w małej miejscowości. Dramat o wierze, winie i drugiej szansie.', 'Dramat'),
  ('Zwierzogród', 2016, 'Króliczka policjantka rozwiązuje sprawę zniknięć w mieście zwierząt. Animacja o uprzedzeniach i współpracy.', 'Animacja'),
  ('Kubo i dwie struny', 2016, 'Chłopiec o muzycznym talencie wyrusza na misję przeciw mrocznemu klanowi. Animacja stop-motion o pamięci i rodzinie.', 'Animacja'),
  ('Klaus', 2019, 'Najgorszy listonosz zostaje wysłany do zamkniętej wioski. Ciepła animacja o tym, jak dobro zmienia ludzi.', 'Animacja'),
  ('Mój sąsiad Totoro', 1988, 'Siostry przeprowadzają się na wieś i spotykają ducha lasu. Spokojna animacja o dzieciństwie i rodzinnej więzi.', 'Animacja'),
  ('Opowieści z Narnii: Lew, Czarownica i stara szafa', 2005, 'Czwórka dzieci trafia do magicznej krainy, gdzie muszą stawić czoła białej czarownicy. Baśń o wierze i odwadze.', 'Fantasy'),
  ('Stardust', 2007, 'Młody chłopak przekracza mur, by przynieść spadającą gwiazdę ukochanej. Przygodowa baśń o miłości i odwadze.', 'Fantasy'),
  ('The Green Knight', 2021, 'Rycerz przyjmuje wyzwanie zielonego rycerza i wyrusza na spotkanie losu. Oniryczna opowieść o honorze i dojrzewaniu.', 'Fantasy'),
  ('Sami swoi', 1967, 'Dwie skłócone rodziny muszą żyć obok siebie po podziale majątku. Klasyczna komedia o kłótniach i serdeczności.', 'Komedia'),
  ('Wielki Lebowski', 1998, 'Bezrobotny fan kręgli zostaje wplątany w sprawę porwania. Absurdalna komedia o bierności i przypadkach.', 'Komedia'),
  ('Borat', 2006, 'Kazachski dziennikarz odkrywa Amerykę i nagrywa reakcje zwykłych ludzi. Satyra na uprzedzenia i konwencje.', 'Komedia'),
  ('Uciekaj!', 2017, 'Młody mężczyzna poznaje rodzinę swojej dziewczyny i czuje, że coś jest nie tak. Horror o uprzedzeniach i przymusie.', 'Horror'),
  ('It Follows', 2014, 'Nastolatka zostaje przeklęta przez coś, co podąża za nią powoli. Horror o strachu i dorastaniu.', 'Horror'),
  ('Babadook', 2014, 'Matka i syn zmagają się z postacią z książki, która nie chce zniknąć. Horror o żałobie i przygnębieniu.', 'Horror'),
  ('Notting Hill', 1999, 'Zwykły właściciel księgarni spotyka znaną aktorkę. Lekka komedia romantyczna o codzienności i miłości.', 'Romans'),
  ('Przed wschodem słońca', 1995, 'Dwójka nieznajomych spędza noc na spacerze po Wiedniu. Film o rozmowie i przelotnej więzi.', 'Romans'),
  ('Dunkierka', 2017, 'Żołnierze czekają na ewakuację z plaży pod ostrzałem. Film wojenny o przetrwaniu i presji czasu.', 'Wojenny'),
  ('Chicago', 2002, 'Młoda gwiazda trafia do więzienia i próbuje wykorzystać skandal. Musical o sławie i manipulacji mediami.', 'Musical')
on conflict (title, year) do nothing;
