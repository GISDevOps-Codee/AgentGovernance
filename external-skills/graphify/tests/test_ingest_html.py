"""Offline HTML conversion checks for both ingestion paths."""
import sys

import pytest

from graphify.ingest import _html_to_markdown


@pytest.fixture(params=["plain", "markdown"])
def convert(request, monkeypatch):
    if request.param == "plain":
        monkeypatch.setitem(sys.modules, "markdownify", None)
    else:
        pytest.importorskip("markdownify")
    return lambda source: _html_to_markdown(source, "https://example.test/")


@pytest.mark.parametrize("tag", ["script", "style"])
@pytest.mark.parametrize("ending", [">", "  >", "\t\n extra>", "/>"])
def test_hidden_content_is_removed_and_surrounding_text_survives(convert, tag, ending):
    source = (
        '<p>Before</p><' + tag.upper() + ' data-note="a > b">'
        'HIDDEN if (a < b) { "markup"; }</' + tag + ending + '<p>After</p>'
    )
    result = convert(source)
    assert "Before" in result and "After" in result
    assert "HIDDEN" not in result and "markup" not in result


@pytest.mark.parametrize("tag", ["script", "style"])
def test_unclosed_element_does_not_leak_its_body(convert, tag):
    result = convert("<p>Visible</p><" + tag + ">HIDDEN")
    assert "Visible" in result and "HIDDEN" not in result


def test_plain_output_keeps_size_limit_and_decodes_entities(monkeypatch):
    monkeypatch.setitem(sys.modules, "markdownify", None)
    result = _html_to_markdown("<p>A &amp; B</p>" + "x" * 9000, "")
    assert result.startswith("A & B ") and len(result) == 8000


def test_markdown_preserves_heading_and_link():
    pytest.importorskip("markdownify")
    result = _html_to_markdown('<h1>Title</h1><script>HIDDEN</script><a href="/help">Help</a>', "")
    assert "# Title" in result and "[Help](/help)" in result
    assert "HIDDEN" not in result


def test_hidden_elements_and_comments_do_not_disclose_text(convert):
    result = convert("Before<!-- NOTE --><script/>HIDDEN</script><style>RULE</style>After")
    assert "Before" in result and "After" in result
    assert not any(word in result for word in ("NOTE", "HIDDEN", "RULE"))


def test_escaped_markup_is_visible_text(convert):
    result = convert("<p>&lt;script&gt;Example&lt;/script&gt;</p>")
    assert "Example" in result


def test_longer_tag_name_does_not_end_hidden_content(convert):
    result = convert("<script>one</scripture>HIDDEN</script><p>After</p>")
    assert "HIDDEN" not in result and "After" in result
