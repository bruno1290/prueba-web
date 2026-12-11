-- Bloquea cualquier registro nuevo cuyo correo no esté en public.admins.
create or replace function public.bloquear_registro_no_admin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.admins where lower(email) = lower(coalesce(new.email, ''))) then
    raise exception 'Registro cerrado';
  end if;
  return new;
end $$;
revoke all on function public.bloquear_registro_no_admin() from public, anon, authenticated;
drop trigger if exists solo_admins_registro on auth.users;
create trigger solo_admins_registro before insert on auth.users
for each row execute function public.bloquear_registro_no_admin();
