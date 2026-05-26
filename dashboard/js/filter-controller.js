/**
 * FilterController — manages secondary element checkbox toggles with "全选" support
 */
class FilterController {
  constructor(filterTypes) {
    this.filterTypes = filterTypes || [];
    this.enabled = new Set();
    this.listeners = [];

    for (var i = 0; i < this.filterTypes.length; i++) {
      if (this.filterTypes[i].defaultEnabled) {
        this.enabled.add(this.filterTypes[i].type);
      }
    }

    this.render();
  }

  render() {
    var container = document.getElementById('filter-checkboxes');
    if (!container) return;

    if (this.filterTypes.length === 0) {
      container.innerHTML = '<span style="font-size:11px;color:var(--text-muted)">无次要元素</span>';
      return;
    }

    var allChecked = this.enabled.size === this.filterTypes.length;
    var html = '<label class="filter-checkbox" style="font-weight:600">' +
      '<input type="checkbox" id="filter-select-all" value="_all_"' + (allChecked ? ' checked' : '') + '>' +
      '全选' +
      '</label>';

    for (var i = 0; i < this.filterTypes.length; i++) {
      var ft = this.filterTypes[i];
      var checked = this.enabled.has(ft.type) ? ' checked' : '';
      html += '<label class="filter-checkbox">' +
        '<input type="checkbox" class="filter-item" value="' + escapeHtml(ft.type) + '"' + checked + '>' +
        escapeHtml(ft.label) + ' (' + ft.count + ')' +
        '</label>';
    }
    container.innerHTML = html;

    var self = this;

    // "全选" handler
    var selectAll = container.querySelector('#filter-select-all');
    if (selectAll) {
      selectAll.addEventListener('change', function() {
        var items = container.querySelectorAll('.filter-item');
        if (this.checked) {
          for (var i = 0; i < items.length; i++) {
            items[i].checked = true;
            self.enabled.add(items[i].value);
          }
        } else {
          for (var i = 0; i < items.length; i++) {
            items[i].checked = false;
            self.enabled.delete(items[i].value);
          }
        }
        self.notify();
        self._syncSelectAll();
      });
    }

    // Individual checkbox handlers
    var items = container.querySelectorAll('.filter-item');
    for (var i = 0; i < items.length; i++) {
      items[i].addEventListener('change', function() {
        if (this.checked) {
          self.enabled.add(this.value);
        } else {
          self.enabled.delete(this.value);
        }
        self.notify();
        self._syncSelectAll();
      });
    }
  }

  _syncSelectAll() {
    var selectAll = document.getElementById('filter-select-all');
    if (selectAll) {
      selectAll.checked = this.enabled.size === this.filterTypes.length;
    }
  }

  getEnabled() {
    return new Set(this.enabled);
  }

  onChange(fn) {
    this.listeners.push(fn);
  }

  notify() {
    for (var i = 0; i < this.listeners.length; i++) {
      this.listeners[i](new Set(this.enabled));
    }
  }
}
