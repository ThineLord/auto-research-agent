"""Exercise browser preferences and responsive navigation without starting a run."""

import pytest
from playwright.sync_api import expect


def choose_theme(page, mode):
    picker = page.locator(".theme-picker")
    picker.locator("summary").click()
    picker.locator(f'label:has([data-theme-preference][value="{mode}"])').click()
    expect(page.locator("html")).to_have_attribute("data-theme-preference", mode)


@pytest.mark.parametrize("dashboard", ["flat"], indirect=True)
def test_mobile_appearance_and_draft(dashboard):
    page = dashboard.page
    page.set_viewport_size({"width": 375, "height": 812})
    page.emulate_media(color_scheme="light", reduced_motion="reduce")
    expect(page.locator('[data-action="motion"]')).to_be_hidden()
    long_name = "A" * 96
    project = dashboard.workspace_root / long_name
    project.mkdir()
    (project / "task.md").write_text("Long project name")
    page.reload()
    page.locator("#project").select_option(long_name)
    root = page.locator("html")
    editor = page.locator("#editor")
    expect(editor).to_have_value("Long project name")
    original = editor.input_value()
    draft = "Unsaved research task · 研究草稿"
    editor.fill(draft)

    for language, theme in [("en", "dark"), ("zh", "light")]:
        if language == "zh":
            page.locator('[data-action="language"]').click()
        expect(root).to_have_attribute("lang", language)
        choose_theme(page, theme)
        expect(root).to_have_attribute("data-theme", theme)
        expect(editor).to_have_value(draft)
        for section, content in [
            ("outputs", "#document"),
            ("analytics", "[data-chart=scores]"),
            ("settings", "[data-setting=appearance]"),
            ("dashboard", "#editor"),
        ]:
            page.locator(f'nav [data-nav="{section}"]').click()
            page.locator(content).wait_for()
            assert root.evaluate("el => el.scrollWidth <= el.clientWidth"), (language, section)
        expect(editor).to_have_value(draft)

    editor.fill(original)
    page.emulate_media(color_scheme="dark")
    page.reload()
    editor.wait_for()
    expect(root).to_have_attribute("lang", "zh")
    expect(root).to_have_attribute("data-theme", "light")
    choose_theme(page, "system")
    expect(root).to_have_attribute("data-theme", "dark")
    page.emulate_media(color_scheme="light")
    expect(root).to_have_attribute("data-theme", "light")
    page.reload()
    editor.wait_for()
    expect(root).to_have_attribute("data-theme-preference", "system")
    assert not dashboard.calls


@pytest.mark.parametrize("dashboard", ["flat"], indirect=True)
def test_motion_control_and_reduced_motion(dashboard):
    page = dashboard.page
    page.emulate_media(reduced_motion="no-preference")
    motion = page.locator('[data-action="motion"]')
    expect(motion).to_have_accessible_name("Pause animation")
    picker = page.locator(".theme-picker")
    picker.locator("summary").click()
    expect(picker.locator(".theme-popover")).to_be_visible()
    motion.focus()
    expect(picker.locator(".theme-popover")).to_be_hidden()
    motion.click()
    expect(motion).to_have_accessible_name("Play animation")
    page.reload()
    expect(motion).to_have_accessible_name("Play animation")
    motion.click()
    expect(motion).to_have_accessible_name("Pause animation")
    page.emulate_media(reduced_motion="reduce")
    expect(motion).to_be_hidden()
    page.emulate_media(reduced_motion="no-preference")
    expect(motion).to_have_accessible_name("Pause animation")
    assert not dashboard.calls
