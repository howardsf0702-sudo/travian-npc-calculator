/** Count actual CSS !important declarations from a parsed PostCSS tree. */
export function countImportantDeclarations(root) {
  if (!root || typeof root.walkDecls !== 'function') {
    throw new TypeError('Expected a PostCSS root or container');
  }

  let count = 0;
  root.walkDecls((decl) => {
    if (decl.important) count += 1;
  });
  return count;
}
