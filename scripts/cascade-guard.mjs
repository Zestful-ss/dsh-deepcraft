/**
 * The cascade guard for the deferred stylesheet split (D72).
 *
 * The split moves a deferred feature's sheets out of the main stylesheet's
 * joined text: inside the main sheet, document order is rank order; the
 * deferred sheets link after it, so the document order of a pair across the
 * seam is the split's, whatever the ranks say. Where two rules of the same
 * specificity can match the same element and touch the same property, the
 * pair's verdict flips with the split — silently, since neither rule moved.
 *
 * This walk is the mechanical form of the overlap analysis the split's first
 * version carried: every rule of every group, compared across every pair of
 * groups, failing the build on a pair that can collide. "Can collide" is
 * decided on the rules' subject compounds: two subjects collide only when
 * nothing on either side excludes the other — an attribute exact-matched to
 * two different values, or two different element names — so a rule proven
 * impossible to share an element with stays out of the report. Tokens that
 * merely differ never prove exclusivity: one element carries several
 * classes, and one attribute's presence never excludes another's.
 *
 * The weight it compares is the selector parser's own per branch, since
 * which branch of a list or an :is() matched decides the specificity. A
 * mismatch on either axis — the weight, or the property sets disjoint — is
 * a pair the cascade already decides the same way before and after the
 * split, and the guard passes it.
 */
import postcss from 'postcss'
import selectorParser from 'postcss-selector-parser'

/**
 * The cascade weight of one parsed selector branch: ids, then classes,
 * attributes and pseudo-classes, then elements and pseudo-elements. The
 * functional pseudo-classes follow the specification: :is(), :not() and
 * :has() carry their heaviest argument's weight, :where() carries nothing,
 * and the legacy single-colon elements count with the elements.
 */
function weightOf(selector) {
  const LEGACY_ELEMENTS = new Set([':before', ':after', ':first-line', ':first-letter'])
  const count = (nodes) => {
    const weight = [0, 0, 0]
    for (const node of nodes) {
      if (node.type === 'id') weight[0] += 1
      else if (node.type === 'class' || node.type === 'attribute') weight[1] += 1
      else if (node.type === 'tag') weight[2] += 1
      else if (node.type === 'pseudo') {
        if (node.value === ':where') continue
        if (node.value === ':is' || node.value === ':not' || node.value === ':has') {
          let heaviest = [0, 0, 0]
          for (const inner of node.nodes) {
            const candidate = count(inner.nodes)
            // Tuple order, not the joined text: ten classes outweigh nine.
            if (candidate[0] > heaviest[0] || (candidate[0] === heaviest[0] && (candidate[1] > heaviest[1] || (candidate[1] === heaviest[1] && candidate[2] > heaviest[2])))) heaviest = candidate
          }
          weight[0] += heaviest[0]
          weight[1] += heaviest[1]
          weight[2] += heaviest[2]
        } else if (LEGACY_ELEMENTS.has(node.value) || node.value.startsWith('::')) {
          weight[2] += 1
        } else if (node.nodes.length === 0) {
          weight[1] += 1
        }
      }
    }
    return weight
  }
  return String(count(selector.nodes))
}

/**
 * One group's inventory: every rule of every contributing sheet, carrying
 * the sheet's rank — the inversion is a per-rank question, and the joined
 * text has lost the sheet boundaries. Every complex branch of a selector
 * list becomes its own entry, with the compound that matches the element
 * itself (the rightmost one), the attribute tokens of that compound
 * including the ones inside its :is() and :not() — both sides of the
 * element identity this guard compares — the specificity, and the rule's
 * declared properties.
 */
function inventoryOf(sheets) {
  const rules = []
  for (const sheet of sheets) {
    const root = postcss.parse(sheet.text)
    root.walkRules((rule) => {
      if (rule.parent.type === 'atrule') return
      const properties = new Set(
        rule.nodes.filter((node) => node.type === 'decl').map((node) => node.prop),
      )
      if (properties.size === 0) return
    const branches = []
    selectorParser((parsed) => {
      parsed.each((selector) => {
        // The subject is the selector's last compound; combinators separate
        // the ancestors from it. The parser flattens nesting, so a compound
        // is the run of nodes after the last combinator of this branch.
        const nodes = selector.nodes.slice()
        let cut = 0
        nodes.forEach((node, index) => {
          if (node.type === 'combinator') cut = index + 1
        })
        // The whole chain informs the collision: a bare structural subject
        // (:first-child, [role=separator]) can only be told apart from
        // another by the ancestors the rule keys on, since two features'
        // element trees never interleave. `attributes`/`elements`/`classes`
        // are the subject compound's own; the chain variants collect every
        // compound of the branch.
        const attributes = []
        const elements = []
        const classes = []
        const chainClasses = []
        const chainAttributes = []
        // A rule ending in a pseudo-element paints that box, and a rule
        // without one paints the element itself: the two never share the
        // box they paint, so the pair cannot collide however the rest of
        // the compounds overlap.
        let pseudoElement = null
        // :is() and :where() contribute their arguments to the vocabulary —
        // any branch may be the one that matched, so the union is the
        // conservative answer. :not() contributes nothing: its arguments are
        // what the element lacks, and a negation that entered the vocabulary
        // would invert both the identity and the shell-gate exclusions.
        const collect = (list, into) => {
          for (const node of list) {
            if (node.type === 'attribute') into.attributes.push({ name: node.attribute, operator: node.operator ?? null, value: node.value ?? null })
            else if (node.type === 'tag') into.elements.push(node.value)
            else if (node.type === 'class') into.classes.push(node.value)
            else if ((node.type === 'pseudo') && (node.value === ':is' || node.value === ':where')) {
              for (const inner of node.nodes) collect(inner.nodes, into)
            }
          }
        }
        const subject = { attributes, elements, classes }
        collect(nodes.slice(cut), subject)
        const chain = { attributes: chainAttributes, elements: [], classes: chainClasses }
        collect(nodes, chain)
        // The skin's own identity vocabulary: a `dsh-deepcraft-` class, or
        // a `data-dsh-deepcraft-` attribute a feature stamps on the elements
        // it owns — both ride the writer's own element tree, and two features'
        // trees never interleave. The body's and html's compounds stay out:
        // their attributes are the gates every rule carries, not identity.
        const identity = new Set(chainClasses.filter((name) => name.startsWith('dsh-deepcraft-')))
        // The gates the body and html carry: exact-valued attributes on the
        // document's unique elements, the one place an ancestor conflict is a
        // real exclusion — a page has one body, and it cannot carry two
        // values of the same gate. The compounds are walked one at a time so
        // the shell's attributes stay apart from the owned elements', and
        // each compound's vocabulary is the same union-over-:is() reading the
        // collect above gives.
        const shellAttributes = []
        let compound = []
        const flush = () => {
          if (compound.length === 0) return
          const reading = { attributes: [], elements: [], classes: [] }
          collect(compound, reading)
          const isShell = reading.elements.includes('body') || reading.elements.includes('html')
          for (const attribute of reading.attributes) {
            if (isShell) shellAttributes.push(attribute)
            else if (attribute.name.startsWith('data-dsh-deepcraft-') && attribute.name !== 'data-dsh-deepcraft-part' && attribute.name !== 'data-dsh-deepcraft-holds') identity.add(attribute.name)
          }
          compound = []
        }
        for (const node of nodes) {
          if (node.type === 'combinator') flush()
          else compound.push(node)
        }
        flush()
        for (const node of nodes.slice(cut)) {
          if (node.type === 'pseudo' && (node.value.startsWith('::') || [':before', ':after', ':first-line', ':first-letter'].includes(node.value))) pseudoElement = node.value.replace(/^:+/, '')
        }
        branches.push({
          selector: String(selector),
          weight: weightOf(selector),
          attributes,
          elements,
          classes,
          pseudoElement,
          identity: [...identity],
          shellAttributes,
          chainClasses,
          chainAttributes,
        })
      })
    }).processSync(rule.selector)
    rules.push({ branches, properties, rank: sheet.rank })
  })
  }
  return rules
}

/**
 * Whether two compounds exclude each other: an attribute both exact-match to
 * different values — one element never carries both — or element names on
 * both sides with none shared, or one side's feature-exclusive class the
 * other never names. That third exclusion is the split's premise itself: a
 * `dsh-deepcraft-<feature>` class is written by that feature alone (D43), so
 * an element carrying it is out of every other group's rules, and an element
 * one side matches only through a host contract attribute is out of the
 * rules keyed on the other feature's classes.
 */
function compoundsExclude(one, other) {
  if (one.pseudoElement !== other.pseudoElement) return true
  for (const first of one.attributes) {
    for (const second of other.attributes) {
      if (first.name !== second.name) continue
      if (first.operator === '=' && second.operator === '=' && first.value !== second.value) return true
    }
  }
  // The document has one body and one html: exact-valued gates on them
  // exclude across branches, wherever in the chain they sit.
  for (const first of one.shellAttributes) {
    for (const second of other.shellAttributes) {
      if (first.name !== second.name) continue
      if (first.operator === '=' && second.operator === '=' && first.value !== second.value) return true
    }
  }
  if (one.elements.length > 0 && other.elements.length > 0) {
    if (!one.elements.some((name) => other.elements.includes(name))) return true
  }
  // A `dsh-deepcraft-` class is written by the feature that owns the element
  // it rides, and a feature never borrows another's element or class names —
  // the shared popover look is a class a feature adds to its own card, never
  // to another feature's. Two branches whose chains carry disjoint skin
  // classes can never match one element. One side keyed and the other bare
  // proves nothing either way: the bare side can still hit the keyed
  // element, unless the bare side is itself confined — which is what the
  // part attribute decides below.
  const firstChain = one.identity
  const secondChain = other.identity
  if (firstChain.length > 0 && secondChain.length > 0) {
    if (!firstChain.some((name) => secondChain.includes(name))) return true
  }
  // The part attribute names the host's own elements, stamped by the parts
  // pass off the host's class table (core/parts-table.ts); a feature's own
  // classes ride the elements the feature itself writes. The two vocabularies
  // do not share an element: a chain keyed on a part is out of the rules
  // keyed on a feature class it never names.
  const partKeyed = (branch) => branch.chainAttributes.some((attribute) => attribute.name === 'data-dsh-deepcraft-part' || attribute.name === 'data-dsh-deepcraft-holds')
  if (partKeyed(one) && secondChain.length > 0 && !firstChain.some((name) => secondChain.includes(name))) return true
  if (partKeyed(other) && firstChain.length > 0 && !secondChain.some((name) => firstChain.includes(name))) return true
  return false
}

/**
 * Compare every pair of groups for colliding rules. Only the pairs the split
 * actually inverts are reports: the main sheet keeps its joined cascade
 * order inside itself, so a main-sheet rule ranked below the deferred
 * group's sheets decided the pair the same way before the split and decides
 * it the same way after. The inversion is a main-sheet rule outranking the
 * deferred sheet — before the split it came later and won, after the split
 * the deferred sheet links after the whole main sheet and wins instead.
 * Two deferred groups compare in full: their link order is whichever chunk
 * arrives first, so neither direction of theirs is guaranteed.
 *
 * @param groups - owner ('' for the main sheet) → `{ sheets }`: the
 *     contributing sheets in cascade order, each `{ text, rank }`.
 * @returns the collision reports: owner pair, the two branches, the shared properties.
 */
export function findCascadeCollisions(groups) {
  const owners = Object.keys(groups)
  const inventories = new Map(owners.map((owner) => [owner, inventoryOf(groups[owner].sheets)]))
  const collisions = []
  for (let first = 0; first < owners.length; first += 1) {
    for (let second = first + 1; second < owners.length; second += 1) {
      for (const one of inventories.get(owners[first])) {
        for (const other of inventories.get(owners[second])) {
          const inverted = (lower, higher) => {
            // A pair counts only when one side is the main sheet outranking
            // the other — the inversion — or neither side is the main sheet,
            // where nothing orders the two sheets at all.
            if (lower.owner === '' || higher.owner === '') {
              const mainRule = lower.owner === '' ? lower : higher
              const otherRule = lower.owner === '' ? higher : lower
              return mainRule.rank > otherRule.rank
            }
            return true
          }
          const firstRule = { owner: owners[first], rank: one.rank }
          const secondRule = { owner: owners[second], rank: other.rank }
          if (!inverted(firstRule, secondRule)) continue
          for (const firstBranch of one.branches) {
            for (const secondBranch of other.branches) {
              if (firstBranch.weight === null || firstBranch.weight !== secondBranch.weight) continue
              if (compoundsExclude(firstBranch, secondBranch)) continue
              const shared = [...one.properties].filter((property) => other.properties.has(property))
              if (shared.length === 0) continue
              collisions.push({
                owners: [owners[first] || '(main)', owners[second] || '(main)'],
                selectors: [firstBranch.selector, secondBranch.selector],
                properties: shared,
              })
            }
          }
        }
      }
    }
  }
  return collisions
}
