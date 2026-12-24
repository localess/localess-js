/**
 * `ngc` for examples: it stops before the templates once the TypeScript code has an error, and a fragment always has
 * one. This reports both, in `tsc`'s format, for the project in the working directory.
 */
import { formatDiagnostics, performCompilation, readConfiguration } from '@angular/compiler-cli';

const { rootNames, options, errors } = readConfiguration('tsconfig.json');
const { diagnostics } = performCompilation({
  rootNames,
  options: { ...options, noEmit: true },
  gatherDiagnostics: program => [
    ...errors,
    ...program.getTsOptionDiagnostics(),
    ...program.getTsSyntacticDiagnostics(),
    ...program.getTsSemanticDiagnostics(),
    ...program.getNgStructuralDiagnostics(),
    ...program.getNgSemanticDiagnostics(),
  ],
});

console.log(formatDiagnostics(diagnostics));
process.exit(diagnostics.length ? 1 : 0);
