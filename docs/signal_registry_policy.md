# Signal Registry Policy

The Signal Registry records strategy signals, including rejected and risk-blocked signals.

Signals are not orders. They must never call exchange APIs or become live execution instructions.

Stored signal outcomes support:

- hit rate by regime;
- cost-adjusted outcome;
- risk filter audit;
- failure analysis.

Rejected signals are preserved because they are research evidence.
