"""Optional Chromium integration checks. First run python app.py --no-open."""

import csv
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

PAGE = Path(__file__).resolve().parents[1] / "BlueScout.html"


def expect_csv(page, saved):
    with page.expect_download() as download:
        page.evaluate("saved => exportRows(saved)", saved)
    with download.value.path().open(encoding="utf-8-sig", newline="") as stream:
        table = list(csv.reader(stream))
    fields = table[0]
    assert all(len(row) == len(fields) for row in table)
    return [dict(zip(fields, row)) for row in table[1:]]


def submit(page, text):
    page.fill("#ask", text)
    page.press("#ask", "Enter")


def check_roles(page):
    # Every visible label should also work in a brief, regardless of the active role.
    checks = page.evaluate("""() => {
        let count = 0, labels = 0;
        for(const role of roles){
            for(const key of data.profiles[role].screen){
                for (const label of [data.metrics[key][0],metric(key).replace("¹","")]){
                    const parsed=parseBrief("£50m "+role+" 90th percentile in "+label,"Striker");
                    if (parsed.role!==role || parsed.rules[key]!==90) throw Error(role+" "+label);
                    labels++;
                }
            }
        }
        for(const year of years){
            setFilter("year",year);
            for(const role of roles){
                setFilter("role",role);
                const keys=data.profiles[role].screen;
                const balance=remaining();
                const fields=Array.from(document.querySelectorAll("[data-rule]"),e=>e.dataset.rule);
                if(fields.join()!==keys.join())throw Error("Wrong filters for "+role);
                for(const [idx,key] of keys.entries()){
                    request.rules={[key]:key==="errors"?2:90};
                    const matches=shortlistPool().matches;
                    const expected=pool.filter(p=>p.club!==state.club && p.mins>=450 &&
                        validPrice(p) && !longShot(p) && p.eur<=balance+1e-6 &&
                        p.pct[idx]!=null && (key==="errors"?p.pct[idx]<=2:p.pct[idx]>=90));
                    if(matches.map(p=>p.i).join()!==expected.map(p=>p.i).join())throw Error(role+" "+key);
                }
                count++;
            }
        }
        setFilter("year",years[0]);
        setFilter("role","Striker");
        return [count,labels];
    }""")
    assert checks[0] == 69
    print(
        "Checked",
        checks[0],
        "role/season combinations and",
        checks[1],
        "typed stat labels.",
    )


def check_budget(page):
    submit(page, "£50m striker, 90th percentile in goals")
    assert page.evaluate("shortlistPool().matches.length") == 13
    assert "£12.41m" in page.locator(".best").inner_text()
    assert page.evaluate("shortlistPool().matches[0].name") == "Donyell Malen"
    assert page.evaluate("shortlistPool().long.some(p=>p.name==='Kylian Mbappé')")
    assert page.evaluate("shortlistPool().unknown.every(p=>!validPrice(p))")
    assert page.evaluate("shortlistPool().over.every(p=>p.eur>remaining())")
    page.get_by_role("button", name="Long Shot").click()
    assert not page.get_by_text("Plan signing", exact=True).count()
    page.get_by_role("button", name="Long Shot").click()
    submit(page, "£12m striker, goals 109")
    assert page.locator("#briefHint.warn").count() == 1
    assert page.evaluate("money(ledger().euros)") == "£50m"
    submit(page, "£40m striker, goals 100, completed layoffs 100, headed shots 100")
    assert page.locator("#briefHint.warn").count() == 1  # unavailable for a striker
    submit(page, "£40m striker, goals 100, completed layoffs 100")
    assert page.locator(".near").count() == 1
    assert page.locator(".evidence .fail").count() > 0
    submit(page, "$70m attacking midfielder, 80th percentile in chances created")
    assert page.evaluate("shortlistPool().matches.length") == 29
    submit(page, "€40m goalkeeper, saves 90, errors 2")
    assert page.evaluate("shortlistPool().matches.length") == 4
    assert page.eval_on_selector("[data-rule=errors]", "a=>a.value") == "2"
    page.locator(".optionRow .save").first.click()
    assert page.evaluate("remaining()") == 40e6
    page.get_by_text("Plan signing", exact=True).first.click()
    assert page.evaluate("remaining()") == 25e6
    assert page.evaluate(
        "shortlistPool().matches.every(p=>!ledger().ids.includes(p.player_id))"
    )
    page.select_option("#ccy", "GBP")
    assert page.evaluate("remaining()") == 25e6
    page.select_option("#window", "Summer")
    assert page.evaluate("purchases().length===0 && saved().length===0")
    page.select_option("#window", "January")
    assert page.evaluate("purchases().length===1 && saved().length===1")
    page.select_option("#club", "Arsenal")
    assert page.evaluate("purchases().length===0 && saved().length===0")
    page.select_option("#club", "Chelsea")
    page.locator(".rowActions button").first.click()
    assert page.evaluate("state.view==='compare'")
    assert page.locator(".bars").count() == 5
    page.get_by_text("Back to budget", exact=True).click()
    page.fill("#cap", "2")
    assert "Over budget" in page.locator("#wallet").inner_text()
    assert not page.evaluate("shortlistPool().matches.length")
    page.fill("#cap", "50")
    page.locator("[data-rule=stops]").fill("80")
    assert page.evaluate("request.rules.stops===80")


def check_shortlist(page):
    page.evaluate("go('list')")
    page.select_option(".statusField select", "Priority target")
    page.fill(".savedRow textarea", "Check positioning, especially crosses")
    page.reload()
    page.evaluate("go('list')")
    data = expect_csv(page, True)
    assert len(data) == 1
    assert data[0]["Role"] == "Goalkeeper"
    assert data[0]["Status"] == "Priority target"
    assert data[0]["Notes"] == "Check positioning, especially crosses"
    assert data[0]["Planned"] == "Yes"
    assert float(data[0]["Estimated value (EUR)"]) == 15e6
    page.evaluate("go('budget')")
    page.locator(".allocated button").click()
    assert page.evaluate("remaining()===ledger().euros && saved().length===1")


def check_lineups(page):
    # A sequential greedy pick loses the second slot in this example.
    counts = page.evaluate("""() => {
        if(assignment([[-90,-80],[-89,-1]]).join()!=="1,0")
            throw Error("Wrong assignment on conflicting roles");
        let total=0,clubs=0;
        for(const year of years) {
            for(const club of clubsFor(year)){
                clubs++;
                const squad=roster(club, year);
                for(const shape of Object.keys(formations)){
                    const xi=regularXI(club,year,shape);
                    const slots=xi.lineup;
                    const picked=slots.map(s=>s.p).concat(xi.bench);
                    const unique=new Set(picked.map(p=>p?.player_id));
                    if(unique.size!==picked.length||slots.length!==11||picked.some(p=>!squad.includes(p)))
                        throw Error([year,club,shape,"duplicate or missing player"].join());
                    if(xi.bench.length!==Math.min(9,squad.length-11))
                        throw Error("Wrong bench size");
                    if(!slots.every(s=>s.score>=0&&s.score<=100&&s.kind!=="gap"))
                        throw Error("Slot score invalid");
                    if(xi.score!==+(slots.reduce((v,s)=>v+s.score,0)/11).toFixed(1))
                        throw Error("Incorrect XI fit");
                    total++;
                }
            }
        }
        return [total,clubs]
    }""")
    assert counts == [1728, 288], counts
    print("Checked 1,728 lineups in 288 club-seasons.")


def check_squad(page):
    page.evaluate("go('squad')")
    assert page.locator(".pitchPlayer").count() == 11
    assert page.locator(".benchGrid button").count() == 9
    assert page.evaluate("remaining()===0 && purchases().length===0 && pitch.trial==null")
    assert not page.locator(".suggested, .arrivalRow").count()
    page.get_by_text("Set your budget", exact=True).click()
    assert page.input_value("#cap") == "0"
    assert page.locator("#wallet .track b").get_attribute("style") == "width:0%"
    assert not page.locator(".optionRow").count()
    page.fill("#cap", "50")
    assert page.evaluate("money(remaining())==='£50m' && !purchases().length")
    page.evaluate("go('squad')")
    assert page.locator("#shape option").count() == 6
    assert page.locator("#club option").count() == 96
    for club in [
        "Arsenal",
        "Barcelona",
        "Roma",
        "Bayern München",
        "Paris Saint-Germain",
        "Chelsea",
    ]:
        page.select_option("#club", club)
        if club!="Chelsea":
            assert page.evaluate("remaining()===0 && !purchases().length")
        assert page.locator("#title").inner_text() == club + " squad"
        assert page.locator(".pitchPlayer").count() == 11
    page.select_option("#shape", "3-5-2")
    assert page.locator(".pitchRow").count() == 5
    page.select_option("#shape", "4-3-3")
    assert page.evaluate("pitch.shape") == "4-3-3"
    assert "2025/26 XI" in page.locator(".needsPane").inner_text()
    initial = page.locator("#xiFit").inner_text()
    balance = page.evaluate("remaining()")
    page.locator(".suggested button").first.click()
    assert page.locator(".pitchPlayer.arrival").count() == 1
    trial = page.evaluate("players[pitch.trial].eur")
    improved = page.locator("#xiFit").inner_text()
    assert float(improved) > float(initial)
    assert page.evaluate("remaining()") == balance
    page.locator(".previewTools .primary").click()
    assert page.evaluate("remaining()") == balance - trial
    assert page.locator("#xiFit").inner_text() == improved
    assert page.locator(".arrivalRow").count() == 1
    page.locator(".suggested button").first.click()
    assert page.locator(".arrivalRow").count() == 2
    assert "Replaces" not in page.locator(".changes").inner_text()
    dropped = page.locator(".departures").inner_text()
    assert (
        dropped.count("Joshua Acheampong") == 1 and dropped.count("Levi Colwill") == 1
    )
    assert page.evaluate("remaining()") == balance - trial
    page.get_by_text("End preview", exact=True).click()
    page.locator(".inc input").uncheck()
    assert page.locator("#xiFit").inner_text() == initial
    assert page.evaluate("remaining()") == balance - trial
    page.locator(".inc input").check()
    assert float(page.locator("#xiFit").inner_text()) >= float(improved)
    page.select_option("#window", "Summer")
    assert page.evaluate("pitch.trial==null && !purchases().length && remaining()===0")
    page.evaluate("go('budget')")
    page.fill("#cap", "50")
    page.evaluate("go('squad')")
    assert page.locator("#xiFit").inner_text() == initial
    page.locator(".pitchPlayer").last.click()
    page.locator("#outside").click()
    assert page.locator(".swapPick").count() > 0
    page.locator(".swapPick").last.click()
    assert float(page.locator("#xiFit").inner_text()) < float(initial)
    assert page.locator(".impactLine .loss").count() == 1
    page.get_by_text("End preview", exact=True).click()
    assert page.locator("#xiFit").inner_text() == initial
    page.locator(".benchGrid button").first.click()
    page.locator(".swapPick").first.click()
    assert page.locator(".pitchPlayer.pinned").count() == 1
    page.select_option("#shape", "4-4-2")
    assert page.locator(".pitchPlayer.pinned").count() == 0
    page.select_option("#year", "2024")
    assert "No prior rating" in page.locator(".needsPane").inner_text()
    page.select_option("#year", "2026")
    page.select_option("#window", "January")
    assert page.locator(".arrivalRow").count() == 1
    page.evaluate("go('budget')")
    page.locator(".allocated button").click()
    assert page.evaluate("remaining()") == balance
    assert page.locator("[data-tier]").count() == 3
    assert page.evaluate("""() => {
        const price=(eur, cash=50e6, age=0)=>spendBand({eur,price_age:age},cash);
        return price(17.5e6)==="low" && price(17.5e6+1)==="mid" &&
            price(50e6)==="mid" && price(50e6+1)==="high" &&
            price(100e6,200e6)==="high" && price(0)==null &&
            price(1e6,50e6,366)==null && price(10e6,20e6)==="mid";
    }""")
    for band in ["low", "mid", "high"]:
        page.locator(f"[data-tier={band}]").click()
        assert page.locator(".optionRow").count() > 0
        assert page.locator(".optionRow .band." + band).count() == page.locator(".optionRow").count()
        assert page.locator(f"[data-tier={band}]").get_attribute("aria-pressed") == "true"
    page.locator("[data-tier=high]").click()
    assert page.evaluate("budgetTab==='matches'")
    page.locator(".optionRow").first.get_by_text("Try in XI").click()
    assert page.evaluate(
        "state.view==='squad' && pitch.trial!=null && remaining()===ledger().euros"
    )
    page.get_by_text("End preview", exact=True).click()
    page.evaluate("go('budget')")


def check_wordmark(page):
    # Read rendered colors so a change in inherited styles cannot hide half the name.
    assert page.get_by_role("button", name="BlueScout home").is_visible()
    contrast = page.evaluate(r"""() => {
        function luminance(color) {
            const [r,g,b] = color.match(/\d+/g).map(n => Number(n)/255)
                .map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
            return .2126*r + .7152*g + .0722*b;
        }
        const bg = luminance(getComputedStyle(document.querySelector("header")).backgroundColor);
        return Array.from(document.querySelectorAll(".brand span"), el => {
            const fg = luminance(getComputedStyle(el).color);
            return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);
        });
    }""")
    assert len(contrast) == 2 and min(contrast) >= 4.5, contrast


def check_reports(page):
    page.evaluate("go('discover')")
    check_wordmark(page)
    page.locator("#theme").click()
    page.reload()
    assert page.evaluate("document.documentElement.dataset.theme==='dark'")
    check_wordmark(page)
    assert page.locator(".flag").count()
    assert page.locator("#theme svg").count() == 2
    assert page.locator("#theme").get_attribute("aria-pressed") == "true"
    assert page.locator(".leagueRail img").count() == 5
    assert page.evaluate("""Array.from(document.querySelectorAll(".leagueRail img"))
        .every(img=>img.complete && img.naturalWidth > 0)""")
    for name in page.evaluate("leagues"):
        page.locator(".leagueRail").get_by_role("button", name=name).click()
        assert page.evaluate("n=>visible.length && visible.every(p=>p.league===n)", name)
    page.locator(".leagueRail").get_by_role("button", name="All leagues").click()
    assert not page.locator("#refine").is_visible()
    page.locator("#filterBtn").click()
    page.select_option("#age", "23")
    assert page.evaluate("visible.length && visible.every(p=>p.age<=23)")
    page.locator("#refine .reset").click()
    assert not page.locator(".statHead").is_visible()
    page.locator(".statDetails summary").click()
    assert page.locator(".statHead").is_visible()
    with page.expect_download() as doc:
        page.get_by_text("PDF", exact=True).first.click()
    assert doc.value.suggested_filename.endswith(".pdf")
    binary = doc.value.path().read_bytes()
    assert binary.startswith(b"%PDF-1.4") and binary.endswith(b"%%EOF\n")
    assert binary[int(binary.split(b"startxref\n")[-1].splitlines()[0]) :].startswith(
        b"xref"
    )
    assert page.evaluate("""() => {
        const p=byId[state.pick];
        const alternatives=similarPlayers(p);
        return alternatives.length>0 && alternatives.every(({q,similarity},j)=>
         q.i!==p.i && canPlan(q) && similarity<=100 && similarity>=0 &&
         (!j||alternatives[j-1].similarity>=similarity))
    }""")
    page.get_by_text("Find similar", exact=True).click()
    page.locator(".similarRow").first.click()
    assert page.evaluate("state.left!==state.right && state.view==='compare'")
    page.get_by_text("Radar", exact=True).click()
    assert page.locator(".radar svg circle").count() == 10
    page.get_by_text("Stats", exact=True).click()
    assert page.locator(".bars").count() == 5
    page.locator("#theme").click()
    page.reload()


def check_views(page):
    page.evaluate("go('discover')")
    results = expect_csv(page, False)
    assert len(results) == 175
    assert float(results[0]["Non-penalty goals percentile"]) == 99.58
    assert results[0]["Market group"] == "Priced"
    page.get_by_text("Graph", exact=True).click()
    point = page.locator("#plot circle").nth(1)
    point.hover(force=True)
    assert page.locator("#tip").is_visible()
    hovered = page.locator("#tip b").inner_text()
    point.click(force=True)
    assert page.locator("#detail h2").inner_text() == hovered
    page.select_option(".plotPick select", index=3)
    assert page.evaluate("state.pick===visible[3].i")
    page.evaluate("go('squad')")
    page.get_by_text("Role review", exact=True).click()
    page.get_by_text("All 23 roles", exact=True).click()
    assert page.locator("button.srow").count() == 23
    page.locator("button.srow").first.click()
    assert page.evaluate("state.view==='budget'")
    page.locator(".aboutBtn").click()
    assert "About BlueScout" in page.locator("dialog").inner_text()
    page.keyboard.press("Escape")
    page.evaluate("pitch.tab='pitch'")
    for width in [320, 390, 670, 768, 901, 1024, 1440]:
        page.set_viewport_size({"width": width, "height": 900})
        for view in ["discover", "budget", "squad", "compare", "list"]:
            page.evaluate("view=>go(view)", view)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (
                width,
                view,
            )


def check_update(page):
    page.goto(PAGE.as_uri())
    page.evaluate("localStorage.clear()")
    page.reload()
    page.click("#club")
    page.fill("#menuSearch", "Arsnal")
    assert "Did you mean" in page.locator("#picker").text_content()
    page.press("#menuSearch", "Enter")
    assert page.evaluate("state.club") == "Arsenal"
    page.click("#role")
    page.fill("#menuSearch", "striekr")
    assert "Striker" in page.inner_text("#picker")
    page.keyboard.press("Escape")
    page.focus("#year")
    page.keyboard.press("Enter")
    page.keyboard.press("ArrowDown")
    page.keyboard.press("Enter")
    assert page.evaluate("state.year") == 2025
    page.click("#role")
    page.fill("#menuSearch", "goalkeeper")
    page.click("#pickList [role=option]")
    assert page.evaluate("state.role") == "Goalkeeper"
    page.reload()
    page.fill("#query", "Mbape")
    page.locator(".hintPill").first.click()
    assert "Mbappé" in page.locator("#detail").inner_text()
    page.fill("#query", "Malen")
    page.get_by_text("Tactical profile", exact=True).click()
    assert "Poacher" in page.inner_text(".roleLead")
    page.locator(".profileMore").last.locator("summary").click()
    assert "rank correlation" in page.inner_text(".profileContent")
    page.click(".rankBar:nth-of-type(2)")
    assert "Striker" in page.inner_text(".roleLead")
    page.click(".profileTabs button:nth-child(2)")
    assert "3-4-2-1" in page.inner_text(".profileContent")
    page.locator(".slotLine").nth(1).click()
    assert "Right winger starts only" in page.locator(".profileContent").text_content()
    page.keyboard.press("Escape")
    count = page.evaluate("""()=>{
        let rated=0;
        for(const p of players){
          const ranks=tacticalRanks(p);
          if(p.mins>=270&&!ranks.length)throw Error("No tactical role for "+p.name);
          for(const r of ranks){
            if(!(r.fit>=0 && r.fit<=100) || r.rows.some(x=>x.player.season>p.season || x.player.mins<270))
              throw Error("Invalid role score or future data for "+p.name);
            if(r.rows.length===1 && (r.spread!==null||r.confidence==="Strong"))
              throw Error("Overconfident single season");
          }
          if(ranks.length)rated++;
        }
        return rated;
    }""")
    assert count == 6392
    print("Checked every player-season, including", count, "with historical evidence.")
    page.evaluate("go('budget')")
    for value in ["£50 million", "50m", "50 million", "50,000,000", "50 000 000", "50 milion"]:
        page.fill("#cap", value)
        assert page.locator("#cap").evaluate("el=>el.checkValidity()"), value
        assert page.evaluate("money(ledger().euros)") == "£50m"
        submit(page, value + " striker")
        assert page.locator("#briefHint").get_attribute("class") in ["", None], value
        assert page.evaluate("money(ledger().euros)") == "£50m"
        assert page.locator(".peerValue").count() == 1
    for tier in ["Attainable Target", "Realistic Target", "Long Shot"]:
        button = page.locator(".groupButtons").get_by_text(tier, exact=True)
        button.hover()
        assert page.locator("#tierTip").inner_text()
        page.keyboard.press("Escape")
        assert not page.locator("#tierTip").count()
    submit(page,"50m striker for Chelsea")
    assert page.evaluate("state.club==='Chelsea' && !request.entity")
    submit(page, "35m stiker")
    assert page.evaluate("money(ledger().euros)") == "£50m"
    page.locator(".hintPill").first.click()
    assert page.evaluate("money(ledger().euros)") == "£35m"
    submit(page, "70m goalkeeper or striker")
    assert page.locator(".hintPill").count() == 2
    for query in ["£10m €20m","50m or 75m","striker 120th percentile goals","-50m"]:
        submit(page, query)
        assert page.evaluate("money(ledger().euros)") == "£35m"
    submit(page,"50m striker Mbape")
    page.locator(".hintPill").first.click()
    assert page.evaluate("request.entity.name") == "Kylian Mbappé"
    submit(page,"50m striker from Arsnal")
    page.locator(".hintPill").first.click()
    assert page.evaluate("request.entity.club") == "Arsenal"
    submit(page, "50m striker")
    page.get_by_text("Plan signing", exact=True).first.click()
    page.once("dialog", lambda dialog: dialog.accept())
    page.get_by_text("Reset plan", exact=True).click()
    assert page.evaluate("remaining()===0 && !purchases().length")
    assert page.evaluate("state.club") == "Chelsea"
    page.evaluate("localStorage.clear()")
    page.reload()


if __name__ == "__main__":
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
        page = browser.new_page(offline=True)
        page.set_default_timeout(5000)
        page.on("pageerror", lambda err: errors.append(str(err)))
        print("Checking menus, profiles and budget interpretation", flush=True)
        check_update(page)
        print("Checking formations", flush=True)
        check_lineups(page)
        check_squad(page)
        print("Checking charts, similar players and PDF", flush=True)
        check_reports(page)
        page.get_by_text("Budget", exact=True).first.click()
        print("Checking role filters", flush=True)
        check_roles(page)
        print("Checking budgets", flush=True)
        check_budget(page)
        print("Checking shortlist", flush=True)
        check_shortlist(page)
        print("Checking navigation", flush=True)
        check_views(page)
        browser.close()
    assert not errors, errors
    print("Browser checks passed.")
