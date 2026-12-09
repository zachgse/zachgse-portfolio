-- =====================================================================
-- Seed the content that was hard-coded in components, so the site looks
-- the same after the switch. Apply AFTER migration 0002_add_portfolio_content_tables.sql.
-- Idempotent: each block inserts only when its table (or row) is empty/absent.
-- Rollback: delete from public.<table>; for the seeded rows.
-- =====================================================================

-- Resume: one current row. Spaces are %20-encoded (valid for validation either way).
insert into public.resumes (label, file_url, is_active)
select 'Zach Estrella - Resume', '/assets/pdf/Zach%20Estrella%20-%20Resume.pdf', true
where not exists (select 1 from public.resumes);

-- Skills: marquee row 1 (left) and row 2 (right), in display order.
insert into public.skills (name, icon, row, sort_order, is_active)
select v.name, v.icon, v.row, v.sort_order, true
from (values
    ('PHP',        '/assets/img/skillset-icons/php.png',        1, 1),
    ('Java',       '/assets/img/skillset-icons/java.png',       1, 2),
    ('Python',     '/assets/img/skillset-icons/python.png',     1, 3),
    ('HTML',       '/assets/img/skillset-icons/html-5.png',     1, 4),
    ('CSS',        '/assets/img/skillset-icons/css-3.png',      1, 5),
    ('Bootstrap',  '/assets/img/skillset-icons/bootstrap.png',  1, 6),
    ('JavaScript', '/assets/img/skillset-icons/java-script.png',1, 7),
    ('TypeScript', '/assets/img/skillset-icons/typescript.png', 1, 8),
    ('React',      '/assets/img/skillset-icons/react.png',      2, 1),
    ('Vue',        '/assets/img/skillset-icons/vue.png',        2, 2),
    ('Next.js',    '/assets/img/skillset-icons/nextjs.png',     2, 3),
    ('Jira',       '/assets/img/skillset-icons/jira.png',       2, 4),
    ('GitHub',     '/assets/img/skillset-icons/github.png',     2, 5),
    ('Bitbucket',  '/assets/img/skillset-icons/bitbucket.png',  2, 6),
    ('MySQL',      '/assets/img/skillset-icons/mysql.png',      2, 7),
    ('Supabase',   '/assets/img/skillset-icons/supabase.png',   2, 8),
    ('WordPress',  '/assets/img/skillset-icons/wordpress.png',  2, 9)
) as v(name, icon, row, sort_order)
where not exists (
    select 1 from public.skills s where s.name = v.name and s.row = v.row
);

-- Expertise (accordion order)
insert into public.expertise (title, description, sort_order, is_active)
select v.title, v.description, v.sort_order, true
from (values
    ('Web Development',
     $d$Full-stack developer with 3+ years of experience building scalable web applications, with a strong backend focus using PHP (Laravel). Experienced in designing RESTful APIs and implementing performance-driven solutions such as Redis caching, rate limiting, and JWT-based authentication. On the frontend, I use Next.js, React, and TypeScript to create responsive, maintainable, and high-performing user interfaces, with an emphasis on clean architecture and seamless system integration.$d$,
     1),
    ('Database Management',
     $d$I primarily work with SQL databases including MySQL, PostgreSQL, and SQLite, focusing on optimized queries, indexing, and efficient data modeling to ensure consistent performance in fast-paced environments. I also have working knowledge of NoSQL databases such as MongoDB, allowing me to handle flexible and unstructured data when needed.$d$,
     2),
    ('UI/UX Design',
     $d$I design intuitive, user-centered interfaces with a strong focus on usability and visual clarity, creating consistent and engaging experiences across devices. I use tools like Figma and WordPress to translate ideas into practical, well-structured designs.$d$,
     3),
    ('Development Tools',
     $d$I use tools such as GitHub, Bitbucket, Jira, Postman, and VS Code to manage version control, streamline collaboration, test APIs, and maintain efficient development workflows.$d$,
     4)
) as v(title, description, sort_order)
where not exists (select 1 from public.expertise e where e.title = v.title);

-- Profile (singleton, id = 1)
insert into public.profile (id, name, photo, email, bio)
values (
    1,
    'Zach Estrella',
    '/assets/img/grad.png',
    'zachgabriel.estrella@gmail.com',
    $b$I’m a Full-Stack Web Developer with 3 years of professional experience, specializing in backend development using PHP (Laravel). I build secure, scalable, and maintainable systems with a strong focus on clean architecture, efficient data flow, and performance optimization. My experience includes designing and integrating RESTful APIs, optimizing SQL databases through indexing and query tuning, and applying structured data modeling for reliable backend systems. I also have exposure to NoSQL solutions such as MongoDB for flexible and unstructured data use cases. On the frontend, I work with React, TypeScript, and Next.js to build responsive, type-safe applications with modern UI patterns. I’ve implemented performance strategies such as caching with Redis, rate limiting, and background processing to improve system reliability and scalability. Recently, I’ve also been exploring AI-powered applications and system design principles, with a growing interest in architecture patterns that support scalable, intelligent, and production-ready software systems.$b$
)
on conflict (id) do nothing;

-- Work experience
insert into public.work_experiences (role, company, logo, started_at, ended_at, is_active)
select 'Web Developer', 'Ziaplex Inc.', '/assets/img/ziaplex.jpg', date '2022-08-01', date '2025-10-01', true
where not exists (
    select 1 from public.work_experiences w where w.role = 'Web Developer' and w.company = 'Ziaplex Inc.'
);
