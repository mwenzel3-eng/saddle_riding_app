alter table saddle_private.critique_settings
  alter column daily_limit set default 2;

update saddle_private.critique_settings
set daily_limit = 2
where singleton = true;
