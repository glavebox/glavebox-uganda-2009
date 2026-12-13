# Glavebox seasonal appearance

## Behaviour

The store defaults to automatic appearance in Africa/Kampala time. It refreshes once a minute while open and on returning to the tab. No scheduled backend jobs, external calendar subscriptions, religion profiling, or paid AI calls are required. The calendar continues to calculate future years; this is automatic calendar-based appearance, not automatic software upgrades.

The footer's Store appearance selector allows a visitor to preview each design or use standard Glavebox. This choice lasts for the visit and is not stored. Navigation retains it; reloading returns to automatic.

Appearance changes greetings, the announcement strip, and the main feature panel's colour glow. Brand identity, products, prices, delivery promises, payment logic, and checkout controls do not change. The uploaded logo remains unaltered apart from cropping its empty margins and sizing it; its symbol is used for the browser icon.

## Christian coverage

- Advent: the four Sundays before Christmas through December 24; restrained violet accents.
- Christmas: December 25 through January 5; evergreen and warm gold accents. This is a storefront window, not a complete denominational liturgical calendar.
- Lent: Ash Wednesday (46 days before Western Easter) until the day before Good Friday; restrained violet accents. This simplified whole-day storefront window is not a religious timetable.
- Good Friday and Holy Saturday: quiet greetings with reduced decorative animation; no sale-specific religious messaging.
- Easter: Gregorian Easter Sunday through the following Sunday; renewal greeting and soft gold accents. The compact eight-day storefront celebration is deliberately shorter than the 50-day liturgical Easter season.

## Islamic coverage and limitation

Ramadan uses month 9 of the Islamic civil calendar; Eid al-Fitr uses days 1–3 of month 10; Eid al-Adha uses days 10–13 of month 12. Emerald/teal accents and warm greetings are visual choices, not claims about mandatory religious colours.

**These dates are estimates, not locally verified dates.** The banner explicitly says that Uganda's moon-sighting announcements determine observance dates. The implementation does not fetch or interpret UMSC announcements, and may differ from Uganda's actual observance. Never use its dates for fasting or prayer guidance. Exact alignment with local announcements would need a trusted, maintained confirmation source; none has been connected.

When observances overlap, both greetings appear with a shared warm-gold palette rather than replacing one faith's season with the other's. Copy addresses “those celebrating/observing,” without assuming the visitor's religion. No sacred texts, worship imagery, or religious discount claims are used.

## Research sources

- [Office of the Vice President of Uganda: national events and public holidays](https://www.vicepresident.go.ug/national-events-and-calender/) confirms Christmas and variable dates for both Eids. Its fixed Easter entries are not reused as future dates.
- [USCCB: liturgical year](https://www.usccb.org/prayer-worship/liturgical-year) explains Christian seasonal structure.
- [USCCB: Advent](https://www.usccb.org/prayer-worship/liturgical-year/advent) explains the four Sundays of preparation and restrained violet design.
- [USCCB: Lent](https://www.usccb.org/prayer-worship/liturgical-year/lent) grounds reflective rather than celebratory treatment.
- [USCCB: Easter](https://www.usccb.org/prayer-worship/liturgical-year/easter) explains Easter's hope and renewal, and distinguishes the 50-day liturgical season.
- [Time and Date: determining Easter](https://www.timeanddate.com/calendar/determining-easter-date.html) explains ecclesiastical calculation rather than real-time astronomical full moon dates.
- [Time and Date: Islamic calendar](https://www.timeanddate.com/calendar/islamic-calendar.html) explains lunar months and why they move through the Gregorian year.
- [Time and Date: moon-sighting rules](https://www.timeanddate.com/calendar/moon-sighting-rules.html) explains local uncertainty and tentative dates.
- [The Independent: Uganda's Ramadan announcement, February 2026](https://www.independent.co.ug/ramadhan-crescent-sighted-fasting-begins-wednesday/) confirms the local role of UMSC moon-sighting announcements. This report is context, not an annual calendar feed.

## Verification

Calendar unit tests cover changing Easter dates, Kampala midnight, Advent boundaries, Christmas rollover, quiet Good Friday, overlapping Lent/Ramadan, estimated Ramadan/Eids, and standard days. Browser checks cover the actual logo loading, all preview modes, automatic/standard switching, mobile overflow, mobile menu search, and public pages. Protected account, administration, checkout and live payment flows were not exercised in this update.