(() => {
  'use strict';

  function create(grid, choose) {
    const $ = id => document.getElementById(id);
    const panel = $('balancePreview');
    const actions = $('balanceReviewActions');
    const confirm = $('balanceConfirm');
    const notice = $('balanceRestriction');
    const meter = $('balanceMeter');
    const projections = [$('capProjection0'), $('capProjection1')];
    const valueFields = ['balanceCurrent','balanceCost','balanceProjected','balanceSeats'].map($);
    const hover = matchMedia('(hover: hover)');
    let model, selected, mode, owner, reading;

    function clear() {
      if (!selected) return;
      owner?.removeAttribute('aria-expanded');
      owner = null;
      selected = null;
      mode = null;
      panel.hidden = true;
      for (const projection of projections) projection.hidden = true;
    }

    function show(id, input, tile) {
      if (grid.inert) return;
      const forecast = model?.records.get(id);
      if (!forecast || selected === id && mode === input) return;
      clear();
      selected = id;
      mode = input;
      owner = tile;
      panel.dataset.mode = mode;
      panel.classList.toggle('is-restricted', !forecast.allowed);
      $('balancePlayer').textContent = forecast.name;
      $('balanceOutcome').textContent = forecast.allowed
        ? 'Допустимый итог '+window.BobrsBalanceForecast.format(forecast.totals)
        : 'Баланс недостижим';
      for (const [index, value] of [forecast.current,forecast.cost,forecast.projected,forecast.seats].entries())
        valueFields[index].textContent = value;
      notice.hidden = forecast.allowed;
      notice.textContent = forecast.reason;
      actions.hidden = mode !== 'review';
      confirm.hidden = !forecast.allowed;
      if (mode === 'review') owner?.setAttribute('aria-expanded','true');
      if (forecast.allowed) {
        const projection = projections[model.side];
        projection.textContent = '→ '+forecast.projected;
        projection.hidden = false;
      }
      panel.hidden = false;
    }

    const tile = target => target?.closest?.('button[data-card-id]');
    grid.addEventListener('pointerover',event => {
      if (!hover.matches || event.pointerType !== 'mouse') return;
      const card = tile(event.target);
      if (card && card !== tile(event.relatedTarget) && mode !== 'review')
        show(card.dataset.cardId,'hover',card);
    });
    grid.addEventListener('pointerout',event => {
      if (mode === 'hover' && owner === tile(event.target) && owner !== tile(event.relatedTarget))
        clear();
    });
    grid.addEventListener('focusin',event => {
      const card = tile(event.target);
      if (hover.matches && card?.matches(':focus-visible') && mode !== 'review')
        show(card.dataset.cardId,'focus',card);
    });
    grid.addEventListener('focusout',event => {
      if (mode === 'focus' && owner === tile(event.target)) clear();
    });

    function dismiss() {
      const card = owner;
      if (card?.isConnected && !grid.inert) card.focus({preventScroll:true});
      clear();
    }
    $('balanceDismiss').addEventListener('click',dismiss);
    confirm.addEventListener('click',() => {
      const id = selected;
      if (mode !== 'review' || grid.inert || !model?.records.get(id)?.allowed) return;
      owner?.focus({preventScroll:true});
      clear();
      choose(id);
    });
    document.addEventListener('keydown',event => {
      if (event.key === 'Escape' && selected) {
        event.preventDefault();
        if (mode === 'review') dismiss();
        else clear();
      }
    });
    new MutationObserver(() => {
      if (grid.inert) clear();
    }).observe(grid,{attributes:true,attributeFilter:['inert']});

    return {
      update(next, scores, revealed) {
        if (model !== next) {
          clear();
          model = next;
        }
        meter.hidden = !revealed;
        const label = scores.join(' : ');
        if (!revealed || reading === label) return;
        reading = label;
        const sum = scores[0]+scores[1];
        const position = sum ? scores[0]/sum : .5;
        meter.style.setProperty('--reading',String(position));
        $('balanceMeterReadout').textContent = label;
        meter.setAttribute('aria-label','Текущие баллы команд '+scores.join(' к '));
      },
      activate(id, event) {
        if (!model || grid.inert) return;
        const review = !hover.matches || event.pointerType === 'touch' ||
          event.sourceCapabilities?.firesTouchEvents;
        if (review || !model.records.get(id)?.allowed) {
          show(id,review?'review':'inspection',event.currentTarget);
          return;
        }
        clear();
        choose(id);
      },
      explain(id) {
        show(id,hover.matches?'inspection':'review',
          grid.querySelector('[data-card-id="'+id+'"]'));
      },
    };
  }

  window.BobrsBalanceInterface = {create};
})();
