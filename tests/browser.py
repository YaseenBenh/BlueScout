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
    page.get_by_role("button", name="Long shots").click()
    assert not page.get_by_text("Plan signing", exact=True).count()
    page.get_by_role("button", name="Matches", exact=False).first.click()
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
    page.get_by_text("All 23 roles", exact=True).click()
    assert page.locator("button.srow").count() == 23
    page.locator("button.srow").first.click()
    assert page.evaluate("state.view==='budget'")
    page.locator(".aboutBtn").click()
    assert "About BlueScout" in page.locator("dialog").inner_text()
    page.keyboard.press("Escape")
    for width in [320, 390, 768, 1024, 1440]:
        page.set_viewport_size({"width": width, "height": 900})
        for view in ["discover", "budget", "squad", "compare", "list"]:
            page.evaluate("view=>go(view)", view)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (
                width,
                view,
            )


if __name__ == "__main__":
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
        page = browser.new_page(offline=True)
        page.set_default_timeout(5000)
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.goto(PAGE.as_uri())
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
