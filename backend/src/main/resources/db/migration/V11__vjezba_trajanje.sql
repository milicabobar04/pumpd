-- ugovor: 3.2, 3.3, 3.4 - cardio vježba (npr. trčanje) se izražava u minutama umjesto u serijama i
-- ponavljanjima. Postojeće vježbe dobijaju NULL (ostaju vježbe sa serijama).
ALTER TABLE vjezba_u_treningu
    ADD COLUMN trajanjeMinuta SMALLINT NULL,
    ADD CONSTRAINT chk_vjezba_trajanje CHECK (
        trajanjeMinuta IS NULL
        OR (trajanjeMinuta > 0 AND brojSerija IS NULL AND brojPonavljanja IS NULL));
