# Skills

Each skill lives in its own folder with a `skill.json` file.

Required fields:
- name
- instructions

Optional fields:
- description
- do (array)
- dont (array)
- tool_guidelines (array)
- examples (array)

The server loads all skills at startup from the `skills/` directory.
