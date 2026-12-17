-- Données de démonstration — à exécuter après schema.sql
begin;
truncate table public.ports cascade;
truncate table public.departures cascade;
truncate table public.containers cascade;
truncate table public.sliders cascade;
truncate table public.services cascade;

insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_antwerp', 'Port d''Anvers', 'Anvers', 'Belgique', 'BE', 'loading', 51.2616, 4.4024);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_hamburg', 'Port de Hambourg', 'Hambourg', 'Allemagne', 'DE', 'loading', 53.5413, 9.9844);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_douala', 'Port de Douala', 'Douala', 'Cameroun', 'CM', 'discharge', 4.0443, 9.7005);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_lagos', 'Port de Lagos (Apapa)', 'Lagos', 'Nigeria', 'NG', 'discharge', 6.4478, 3.3946);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_abidjan', 'Port d''Abidjan', 'Abidjan', 'Côte d''Ivoire', 'CI', 'discharge', 5.3, -4.0333);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_cotonou', 'Port de Cotonou', 'Cotonou', 'Bénin', 'BJ', 'discharge', 6.3556, 2.4264);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_lome', 'Port de Lomé', 'Lomé', 'Togo', 'TG', 'discharge', 6.1319, 1.2333);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_dakar', 'Port de Dakar', 'Dakar', 'Sénégal', 'SN', 'discharge', 14.6928, -17.4464);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_libreville', 'Port de Libreville', 'Libreville', 'Gabon', 'GA', 'discharge', 0.3939, 9.4526);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_tema', 'Port de Tema', 'Tema', 'Ghana', 'GH', 'discharge', 5.6294, 0.0094);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_conakry', 'Port de Conakry', 'Conakry', 'Guinée', 'GN', 'discharge', 9.515, -13.7122);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_pointe_noire', 'Port de Pointe-Noire', 'Pointe-Noire', 'Congo', 'CG', 'discharge', -4.797, 11.863);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_matadi', 'Port de Matadi', 'Matadi', 'RD Congo', 'CD', 'discharge', -5.8203, 13.4496);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_banjul', 'Port de Banjul', 'Banjul', 'Gambie', 'GM', 'discharge', 13.4523, -16.5778);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_bata', 'Port de Bata', 'Bata', 'Guinée équatoriale', 'GQ', 'discharge', 1.8627, 9.7606);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_casablanca', 'Port de Casablanca', 'Casablanca', 'Maroc', 'MA', 'discharge', 33.605, -7.595);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_conakry_transit', 'Conakry (Transit)', 'Conakry', 'Guinée', 'GN', 'discharge', 9.515, -13.7122);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_dakar_transit', 'Dakar (Transit)', 'Dakar', 'Sénégal', 'SN', 'discharge', 14.6928, -17.4464);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_freetown', 'Port de Freetown', 'Freetown', 'Sierra Leone', 'SL', 'discharge', 8.4657, -13.2317);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_luanda', 'Port de Luanda', 'Luanda', 'Angola', 'AO', 'discharge', -8.8137, 13.2302);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_malabo', 'Port de Malabo', 'Malabo', 'Guinée équatoriale', 'GQ', 'discharge', 3.7523, 8.7378);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_monrovia', 'Port de Monrovia', 'Monrovia', 'Libéria', 'LR', 'discharge', 6.3156, -10.8014);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_nouakchott', 'Port de Nouakchott', 'Nouakchott', 'Mauritanie', 'MR', 'discharge', 18.0834, -16.0306);
insert into public.ports (id, name, city, country, country_code, role, lat, lng) values ('port_takoradi', 'Port de Takoradi', 'Takoradi', 'Ghana', 'GH', 'discharge', 4.905, -1.762);

insert into public.departures (id, ship, from_port_id, to_port_id, status, note, created_at) values ('dep_atlantic', 'MV Atlantic Star', 'port_antwerp', 'port_douala', 'open', 'Voitures, 4x4 et engins', now());
insert into public.departures (id, ship, from_port_id, to_port_id, status, note, created_at) values ('dep_hansa', 'MV Hansa Pioneer', 'port_hamburg', 'port_lagos', 'open', 'Tous véhicules, utilitaires et remorques', now());
insert into public.departures (id, ship, from_port_id, to_port_id, status, note, created_at) values ('dep_provence', 'MV Provence Express', 'port_hamburg', 'port_abidjan', 'open', 'Véhicules et machinerie légère', now());
insert into public.departures (id, ship, from_port_id, to_port_id, status, note, created_at) values ('dep_scheldt', 'MV Scheldt Rover', 'port_antwerp', 'port_cotonou', 'full', 'Complet — liste d’attente', now());
insert into public.departures (id, ship, from_port_id, to_port_id, status, note, created_at) values ('dep_elbe', 'MV Elbe Trader', 'port_hamburg', 'port_lome', 'open', 'Expédition régulière', now());
insert into public.departures (id, ship, from_port_id, to_port_id, status, note, created_at) values ('dep_thonet', 'MV Thonét Bay', 'port_hamburg', 'port_douala', 'open', 'Véhicules particuliers et 4x4', now());
insert into public.departures (id, ship, from_port_id, to_port_id, status, note, created_at) values ('dep_waasland', 'MV Waasland Star', 'port_antwerp', 'port_tema', 'open', 'Véhicules et matériel roulant', now());
insert into public.departures (id, ship, from_port_id, to_port_id, status, note, created_at) values ('dep_albana', 'MV Albana Trader', 'port_hamburg', 'port_dakar', 'open', 'Voitures, motos et engins', now());
insert into public.departures (id, ship, from_port_id, to_port_id, status, note, created_at) values ('dep_rhone', 'MV Rhône Express', 'port_antwerp', 'port_matadi', 'open', 'Véhicules et marchandises roulantes', now());
insert into public.departures (id, ship, from_port_id, to_port_id, status, note, created_at) values ('dep_helvetia', 'MV Helvetia Bridge', 'port_antwerp', 'port_libreville', 'open', 'Départ régulier Belgique → Gabon', now());
insert into public.departures (id, ship, from_port_id, to_port_id, status, note, created_at) values ('dep_kongo', 'MV Kongo Star', 'port_antwerp', 'port_matadi', 'departed', 'Départ effectué', now());

insert into public.containers (id, name, short_name, description, dimensions, volume, image, active) values ('c20', 'Conteneur 20 pieds', '20 ft', 'Idéal pour un déménagement, du stockage compact ou une petite expédition. Fermé, sécurisé et facile à transporter.', '6,06 × 2,44 × 2,59 m', '33,2 m³', '/img/containers/20ft.jpg', true);
insert into public.containers (id, name, short_name, description, dimensions, volume, image, active) values ('c40', 'Conteneur 40 pieds', '40 ft', 'Le format le plus demandé pour le fret et le stockage. Deux fois la capacité d’un 20 pieds, avec une surface au sol maximale.', '12,19 × 2,44 × 2,59 m', '67,7 m³', '/img/containers/40ft.jpg', true);
insert into public.containers (id, name, short_name, description, dimensions, volume, image, active) values ('c40hc', 'Conteneur 40 pieds High Cube', '40 ft HC', 'Plus haut de 30 cm qu’un conteneur standard, il offre un volume accru pour les marchandises volumineuses.', '12,19 × 2,44 × 2,90 m', '76,4 m³', '/img/containers/40ft-hc.jpg', true);

insert into public.sliders (id, src, caption, sub, "order", active) values ('slide1', '/img/slider/slide1.jpg', 'Expédition de véhicules, d’Europe vers l’Afrique', 'Voitures, 4x4, utilitaires et engins — départs réguliers d’Anvers et Hambourg', 1, true);
insert into public.sliders (id, src, caption, sub, "order", active) values ('slide2', '/img/slider/slide2.jpg', 'Vos véhicules chargés au port', 'Voitures et pick-up embarqués directement à bord des navires', 2, true);
insert into public.sliders (id, src, caption, sub, "order", active) values ('slide3', '/img/slider/slide3.jpg', 'Traversées directes vers l’Afrique', 'Afrique de l’Ouest et centrale desservies chaque semaine', 3, true);
insert into public.sliders (id, src, caption, sub, "order", active) values ('slide4', '/img/slider/slide4.jpg', 'Enlèvement vendeur – Acheminement au port', 'Cotation d’expédition vers nos ports d’Afrique en moins de 24 h', 4, true);
insert into public.sliders (id, src, caption, sub, "order", active) values ('slide5', '/img/slider/slide5.jpg', 'Un accompagnement de bout en bout', 'Enlèvement à votre ville et expédition jusqu’aux ports d’Afrique', 5, true);

insert into public.services (id, name, icon, description, "order", active) values ('svc_dedouanement', 'Dédouanement & transit', '🛃', 'Prise en charge des formalités douanières à l’import comme à l’export : documents, déclarations, suivi.', null, true);
insert into public.services (id, name, icon, description, "order", active) values ('svc_routier', 'Transport routier', '🚛', 'Enlèvement de votre véhicule et acheminement jusqu’au port, partout en Afrique de l’Ouest et du Centre.', null, true);
insert into public.services (id, name, icon, description, "order", active) values ('svc_assurance', 'Assurance cargo', '🛡️', 'Assurance ad valorem pour vos véhicules et marchandises, de la prise en charge jusqu’à la livraison.', null, true);
insert into public.services (id, name, icon, description, "order", active) values ('svc_groupage', 'Groupage & consolidation', '📦', 'Regroupement de plusieurs expéditions pour réduire les coûts et optimiser le remplissage.', null, true);

commit;
