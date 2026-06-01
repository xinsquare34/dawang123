# User Command Summary Policy

User command summary generates the next local commands based on current state: npm missing, build unverified, waiting for real data, ready for single lab, ready for batch lab, or lab completed.

Blocked commands must be shown when prerequisites are missing. The summary must not claim a command has passed unless there is a recorded local result or generated artifact.
