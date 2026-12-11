-- Align items with the project plan: the embedded text lives in description,
-- and category is what the app filters on and what Qdrant Visualize colours by.
-- Runs after the seed on a fresh database, so the backfill below still finds the
-- 40 films created by 20261211120002_seed_items.sql.

alter table public.items rename column overview to description;

alter table public.items add column if not exists category text;
alter table public.items add column if not exists image_url text;

-- Categories for the seeded catalog, matched by title.
update public.items as item
set category = known.category
from (values
  ('Incepcja', 'Sci-Fi'),
  ('Matrix', 'Sci-Fi'),
  ('Interstellar', 'Sci-Fi'),
  ('Nowy początek', 'Sci-Fi'),
  ('Łowca androidów', 'Sci-Fi'),
  ('Blade Runner 2049', 'Sci-Fi'),
  ('Gwiezdne wojny: Nowa nadzieja', 'Sci-Fi'),
  ('Ojciec chrzestny', 'Kryminał'),
  ('Chłopcy z ferajny', 'Kryminał'),
  ('Pulp Fiction', 'Kryminał'),
  ('Parasite', 'Kryminał'),
  ('Siedem', 'Thriller'),
  ('Milczenie owiec', 'Thriller'),
  ('Memento', 'Thriller'),
  ('Skazani na Shawshank', 'Dramat'),
  ('Zielona mila', 'Dramat'),
  ('Forrest Gump', 'Dramat'),
  ('Lista Schindlera', 'Dramat'),
  ('Pianista', 'Dramat'),
  ('Trzy billboardy za Ebbing, Missouri', 'Dramat'),
  ('Whiplash', 'Dramat'),
  ('Zimna wojna', 'Dramat'),
  ('Szeregowiec Ryan', 'Wojenny'),
  ('Czas apokalipsy', 'Wojenny'),
  ('Gladiator', 'Historyczny'),
  ('Waleczne serce', 'Historyczny'),
  ('Władca Pierścieni: Drużyna Pierścienia', 'Fantasy'),
  ('Władca Pierścieni: Dwie wieże', 'Fantasy'),
  ('Władca Pierścieni: Powrót króla', 'Fantasy'),
  ('Harry Potter i Kamień Filozoficzny', 'Fantasy'),
  ('Toy Story', 'Animacja'),
  ('Shrek', 'Animacja'),
  ('Król lew', 'Animacja'),
  ('Spirited Away: W krainie bogów', 'Animacja'),
  ('Spider-Man: Uniwersum', 'Animacja'),
  ('Kac Vegas', 'Komedia'),
  ('Miś', 'Komedia'),
  ('Lśnienie', 'Horror'),
  ('Obecność', 'Horror'),
  ('La La Land', 'Musical')
) as known(title, category)
where item.title = known.title and item.category is null;

-- Anything added by hand keeps working; it lands in a catch-all category and is
-- listed by db:check so it can be fixed.
update public.items set category = 'Inne' where category is null;

alter table public.items alter column category set not null;
