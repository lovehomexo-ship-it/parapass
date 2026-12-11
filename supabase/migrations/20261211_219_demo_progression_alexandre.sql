/*
  # Démo parachutiste : des sauts évalués, pour que « Ma Progression » ne soit plus vide

  Le compte de démonstration (demo@parapass.fr, Alexandre Dupont) a 269 sauts
  mais aucun n'était évalué : la page Progression n'affichait que des tirets.
  On évalue ses 40 derniers sauts, avec une progression lisible (des notes
  moyennes il y a 40 sauts, bonnes aujourd'hui).

  Données fictives, sur le seul compte de démo. Rejouable sans doublon : un saut
  déjà évalué n'est pas touché.
*/
insert into jump_progression (
  jump_id, user_id, note_globale, note_ouverture_voile, note_atterrissage, note_mental,
  note_tete, note_bassin, note_jambes, note_bras,
  sortie_avion, retour_face_sol, vigilance_altitude, ouverture, separation, trajectoire,
  declenchement, pilotage_voile, circuit_atterro, precision_atterro, gestion_urgences,
  precision_metres, created_at
)
select
  s.id, s.parachutiste_id,
  case when rn <= 5 then 5 when rn <= 8 then 4 + (rn % 3 = 0)::int when rn <= 22 then 4 - (rn % 4 = 0)::int else 3 + (rn % 5 = 0)::int end,
  case when rn <= 15 then 5 - (rn % 4 = 0)::int else 4 - (rn % 6 = 0)::int end,
  case when rn <= 10 then 4 when rn <= 26 then 3 + (rn % 2)::int else 3 end,
  case when rn <= 12 then 5 - (rn % 5 = 0)::int else 4 end,
  case when rn <= 20 then 5 else 4 end,
  case when rn <= 14 then 4 else 3 end,
  case when rn <= 9 then 4 else 3 end,
  case when rn <= 18 then 4 + (rn % 7 = 0)::int else 4 end,
  'maitrise', 'maitrise', 'maitrise', 'maitrise',
  case when rn <= 24 then 'maitrise' else 'en_cours' end,
  case when rn <= 16 then 'maitrise' else 'en_cours' end,
  'maitrise', 'maitrise',
  case when rn <= 20 then 'maitrise' else 'en_cours' end,
  case when rn <= 6 then 'maitrise' else 'en_cours' end,
  case when rn <= 30 then 'maitrise' else 'en_cours' end,
  case when rn <= 10 then 6 + (rn * 3) % 9 when rn <= 26 then 12 + (rn * 5) % 16 else 22 + (rn * 7) % 25 end,
  s.date_saut::timestamptz + interval '19 hours'
from (
  select s.*, row_number() over (order by s.date_saut desc, s.created_at desc) as rn
  from sauts s
  join auth.users au on au.id = s.parachutiste_id
  where au.email = 'demo@parapass.fr' and s.is_tunnel = false
) s
where s.rn <= 40
  and not exists (select 1 from jump_progression j where j.jump_id = s.id);
