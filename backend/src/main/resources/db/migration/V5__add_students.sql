insert into students (name, group_name, isu, dormitory, room, term, international, note)
select
    (array['Иванов', 'Петров', 'Смирнов', 'Кузнецов', 'Попов', 'Васильев', 'Соколов', 'Морозов'])[n % 8 + 1]
        || ' ' || (array['Иван', 'Алексей', 'Дмитрий', 'Сергей', 'Михаил', 'Андрей', 'Павел', 'Николай'])[(n / 8) % 8 + 1]
        || ' ' || (array['Иванович', 'Петрович', 'Сергеевич', 'Александрович'])[(n / 64) % 4 + 1],
    'M3' || (n % 4 + 1)::text || lpad((n % 30 + 1)::text, 2, '0'),
    n::text,
    n % 8 + 1,
    (n % 20 + 1)::text || lpad((n % 99 + 1)::text, 2, '0'),
    date '2023-09-01' + n % 1000,
    n % 5 = 0,
    ''
from generate_series(100000, 999999) as numbers(n)
where not exists (select 1 from students where isu = n::text)
limit greatest(10000 - (select count(*) from students), 0);
