# Reproducible Experiment Policy

Hermes experiments must be rerunnable with the same dataset ids, strategy version, parameter set, random seed, validation config, and cost scenario. The platform remains a local research system and does not execute real trades.

## Required Experiment Inputs

- experiment id
- strategy version id
- dataset ids
- parameter set
- random seed
- cost scenario
- validation config
- permutation config
- walk-forward config
- promotion gate config

## Hashes

Each run records:

- config hash
- result hash
- report artifact id
- status
- warnings

Same inputs should produce the same result hash or stay within a documented tolerance. If not, the run is marked unreproducible.

## Promotion Rule

An unreproducible experiment cannot advance. Missing experiment records cap promotion at L1. Missing artifact reports cap promotion at L2.

## Research Boundary

Reproducibility is about research auditability. It is not a live trading readiness claim and is not investment advice.
