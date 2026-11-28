# Damask Parfumerie: uputstvo

## Dodavanje parfema i dekanata
1. Otvorite `vas-sajt.ba/admin` i prijavite se.
2. **Katalog → Parfemi i dekanti → Add parfem**.
3. Popunite naziv, brend, kategoriju, sliku, cijenu flakona i cijene dekanata (5 ml / 10 ml).
   Polje dekanta ostavite prazno ako taj dekant ne nudite.
4. Kliknite **Save**. Sajt se osvježi za 1–2 minute.

- **Sniženje:** upišite "Staru cijenu" i sajt sam izračuna popust (-x%).
- **Nema na stanju:** isključite "Na stanju". Parfem ostaje vidljiv, ali se ne može naručiti.
- **Istaknut:** parfem se prikazuje među prvima.

## Narudžbe
Narudžbe stižu na parfumeriedamask@gmail.com (preko servisa FormSubmit).
**Prvi put:** nakon prve narudžbe na taj mejl stiže poruka od FormSubmita s linkom za aktivaciju. Kliknite ga, inače narudžbe neće stizati.

## Lokalni pregled
```
python -m http.server 8080 --directory E:/PafremiSlike/sajt
```
Zatim otvorite http://localhost:8080
