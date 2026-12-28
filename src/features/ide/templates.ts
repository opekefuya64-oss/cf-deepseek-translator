// Preserve the insertion line and its spaces even when a formatter trims blank lines.
const indent = ' '.repeat(4);
export const IDE_TEMPLATES = {
  cpp: `#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n\n${indent}\n    return 0;\n}\n`,
  c: `#include <stdio.h>\n\nint main(void) {\n${indent}\n    return 0;\n}\n`,
  py: `import sys\n\ndef solve():\n    data = sys.stdin.read().split()\n    if not data:\n        return\n${indent}\n\nif __name__ == "__main__":\n    solve()\n`,
  java: `import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws Exception {\n        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));\n${indent}${indent}\n    }\n}\n`,
  rust: `use std::io::{self, Read};\n\nfn main() {\n    let mut input = String::new();\n    io::stdin().read_to_string(&mut input).unwrap();\n${indent}\n}\n`,
};
export function ideLangFamily(name: string) {
  const s = String(name || '').toLowerCase();
  if (/python|pypy/.test(s)) return 'py';
  if (/rust/.test(s)) return 'rust';
  if (/java\b/.test(s) && !/javascript/.test(s)) return 'java';
  if (/gcc c\d|\bc11\b|\bc99\b/.test(s) && !/\+\+/.test(s)) return 'c';
  return 'cpp';
}
