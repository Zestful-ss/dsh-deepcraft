/**
 * The long-text case (D89): against the stand-in's own conversation column,
 * sent long user bubbles fold behind one toggle while short ones and assistant
 * rows keep the host's shape, expansion state follows the flow key rather than
 * the text, a bubble appearing from hiding is measured then, and the whole
 * feature hands the page to dsh-npie-fold's live stylesheet mark.
 *
 * Only the skin's own surfaces are exercised here: the stand-in's layout is
 * not the host's, so what this proves is mounting, state, arbitration and
 * teardown — the folding verdict itself is the real-host scenario's.
 */
(function () {
  var probe = window.__dshSmokeProbe
  var sleep = probe.sleep
  var r = probe.report

  probe.step(async function () {
    await probe.onlyFor(['long-text'], async function () {
      // The transcript rows the case reads: one long and one short user
      // message, one long assistant message, and a second long user message
      // carrying the same text as the first, under its own flow key.
      var body = 'word '.repeat(640)
      var column = document.querySelector('[data-conversation-scroll]')
      function flowNode(kind, key, text) {
        var wrapper = document.createElement('div')
        wrapper.setAttribute('data-chat-flow-key', key)
        wrapper.setAttribute('data-chat-flow-kind', kind)
        // The stand-in's column spans the whole window, where even a long
        // message stays under the cap; a real bubble sits in the host's narrow
        // reading column, which this width stands for.
        wrapper.style.maxWidth = '480px'
        var bubble = document.createElement('div')
        bubble.setAttribute('data-message-bubble', '')
        bubble.textContent = text
        wrapper.appendChild(bubble)
        return wrapper
      }
      var inner = document.createElement('div')
      inner.setAttribute('data-conversation-session', 'smoke-long-text')
      inner.appendChild(flowNode('user', 'row-long-a', body))
      inner.appendChild(flowNode('user', 'row-short', 'short'))
      inner.appendChild(flowNode('assistant-step', 'row-assistant', body))
      inner.appendChild(flowNode('user', 'row-long-b', body))
      var hiddenNode = flowNode('user', 'row-hidden', body)
      hiddenNode.style.display = 'none'
      inner.appendChild(hiddenNode)
      column.insertBefore(inner, column.firstChild)

      function bubbles() {
        return {
          longA: column.querySelector('[data-chat-flow-key="row-long-a"] [data-message-bubble]'),
          longB: column.querySelector('[data-chat-flow-key="row-long-b"] [data-message-bubble]'),
          short: column.querySelector('[data-chat-flow-key="row-short"] [data-message-bubble]'),
          assistant: column.querySelector('[data-chat-flow-key="row-assistant"] [data-message-bubble]'),
          hidden: column.querySelector('[data-chat-flow-key="row-hidden"] [data-message-bubble]'),
        }
      }
      function toggles() {
        return column.querySelectorAll('button.dsh-deepcraft-message-fold-toggle')
      }
      function toggleIn(key) {
        return column.querySelector('[data-chat-flow-key="' + key + '"] button.dsh-deepcraft-message-fold-toggle')
      }
      function folded(el) {
        return el !== null && el.hasAttribute('data-dsh-deepcraft-message-folded')
      }

      var report = {}
      await probe.settle(150)
      await sleep(150)
      var first = bubbles()
      report.initial = {
        longFolded: folded(first.longA),
        longToggleCount: toggleIn('row-long-a') !== null && column.querySelectorAll('[data-chat-flow-key="row-long-a"] button.dsh-deepcraft-message-fold-toggle').length === 1,
        shortFolded: folded(first.short),
        shortToggle: toggleIn('row-short') !== null,
        assistantFolded: folded(first.assistant),
        assistantToggle: toggleIn('row-assistant') !== null,
        secondToggle: toggleIn('row-long-b') !== null,
        hiddenFolded: folded(first.hidden),
        hiddenToggle: toggleIn('row-hidden') !== null,
      }

      // Expand the first long message: the bubble opens, the attribute leaves,
      // and the same-text message under its own flow key stays folded.
      var toggleA = toggleIn('row-long-a')
      if (toggleA !== null) toggleA.click()
      await probe.settle(120)
      await sleep(120)
      var afterExpand = bubbles()
      report.expanded = {
        attributeGone: !folded(afterExpand.longA),
        ariaExpanded: toggleIn('row-long-a') !== null ? toggleIn('row-long-a').getAttribute('aria-expanded') : null,
        text: toggleIn('row-long-a') !== null ? toggleIn('row-long-a').textContent : null,
        otherStillFolded: folded(afterExpand.longB),
        stillOneToggle: toggles().length,
      }

      // Collapse it back: the fold returns and the remembered expansion is forgotten.
      if (toggleIn('row-long-a') !== null) toggleIn('row-long-a').click()
      await probe.settle(120)
      await sleep(120)
      report.collapsed = {
        folded: folded(bubbles().longA),
        ariaExpanded: toggleIn('row-long-a') !== null ? toggleIn('row-long-a').getAttribute('aria-expanded') : null,
      }

      // The hidden node appearing is measured then, without any text change.
      hiddenNode.style.display = ''
      await probe.settle(150)
      await sleep(200)
      report.hiddenShown = {
        folded: folded(bubbles().hidden),
        toggle: toggleIn('row-hidden') !== null,
      }

      // dsh-npie-fold running on the page: its live stylesheet mark stands
      // both behaviours down, and its removal brings them back (D89).
      var npie = document.createElement('style')
      npie.setAttribute('data-plugin', 'dsh-npie-fold')
      npie.textContent = '/* stand-in for the peer plugin */'
      document.head.appendChild(npie)
      await sleep(250)
      report.peerActive = {
        toggleCount: column.querySelectorAll('button.dsh-deepcraft-message-fold-toggle').length,
        foldedCount: column.querySelectorAll('[data-dsh-deepcraft-message-folded]').length,
        sheet: document.getElementById('dsh-deepcraft-style') !== null,
      }
      npie.remove()
      await sleep(250)
      await probe.settle(150)
      report.peerGone = {
        folded: folded(bubbles().longA),
        toggleCount: toggles().length,
      }
      var npieAgain = document.createElement('style')
      npieAgain.setAttribute('data-plugin', 'dsh-npie-fold')
      document.head.appendChild(npieAgain)
      await sleep(250)
      report.peerReturned = {
        toggleCount: column.querySelectorAll('button.dsh-deepcraft-message-fold-toggle').length,
      }
      npieAgain.remove()
      await sleep(250)

      // The preference switch off: every control leaves. Back on, the state is rebuilt.
      window.__pushForm({ longTextFolding: false })
      await sleep(250)
      report.switchedOff = {
        toggleCount: column.querySelectorAll('button.dsh-deepcraft-message-fold-toggle').length,
        foldedCount: column.querySelectorAll('[data-dsh-deepcraft-message-folded]').length,
      }
      window.__pushForm({ longTextFolding: true })
      await sleep(250)
      await probe.settle(150)
      report.switchedOn = {
        folded: folded(bubbles().longA),
        toggleCount: toggles().length,
      }

      // The stand-in's rows leave with the probe itself, so the teardown reads a clean page.
      inner.remove()
      await sleep(150)
      r.longText = report
    })
  })
})()
