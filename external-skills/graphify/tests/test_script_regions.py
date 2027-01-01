"""Regression checks for source spans shared by the template extractors."""
import pytest

from graphify.extract import (
    _astro_mask_non_script, _ejs_mask_non_script, _php_mask_to_script_blocks,
    _svelte_mask_non_script, _vue_mask_non_script,
)


@pytest.fixture(params=[_vue_mask_non_script, _svelte_mask_non_script,
                        _astro_mask_non_script, _ejs_mask_non_script,
                        _php_mask_to_script_blocks])
def mask(request):
    def apply(src):
        value = request.param(src)
        return value[0] if isinstance(value, tuple) else value
    return apply


@pytest.mark.parametrize("end", ["</ScRiPt>", "</script />", "</SCRIPT data-end>"])
def test_exact_script_spans(mask, end):
    src = ('<script-widget>skipMe()</script-widget>\r\n'
           '<ScRiPt data-label="a > b">runOne()' + end +
           '\r\n<div>outside()</div><script>runTwo()</script>')
    result = mask(src)
    assert "skipMe" not in result and "outside" not in result
    assert result.count("\r\n") == 2
    for call in ("runOne()", "runTwo()"):
        assert result.encode().index(call.encode()) == src.encode().index(call.encode())


def test_close_prefix_is_data(mask):
    src = '<script>const label = "</scripture>"; stillHere()</script>after'
    assert 'stillHere()' in mask(src)
    assert 'after' not in mask(src)


def test_incomplete_final_script_is_ignored(mask):
    assert "unfinished" not in mask("<script>ok()</script><script>unfinished()")


@pytest.mark.parametrize("kind", ['"module"', "'text/javascript'", "application/javascript"])
def test_script_type_selection(mask, kind):
    src = f'<script type={kind}>keepModule()</script>'
    assert 'keepModule()' in mask(src)
