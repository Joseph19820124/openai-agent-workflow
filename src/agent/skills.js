import fs from "fs";
import path from "path";

const SKILL_FILE = "skill.json";

export const loadSkills = (skillDir) => {
  const skills = new Map();
  if (!fs.existsSync(skillDir)) {
    return skills;
  }

  const entries = fs.readdirSync(skillDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }
    const skillPath = path.join(skillDir, entry.name, SKILL_FILE);
    if (!fs.existsSync(skillPath)) {
      continue;
    }
    const raw = fs.readFileSync(skillPath, "utf8");
    try {
      const parsed = JSON.parse(raw);
      if (!parsed.name || !parsed.instructions) {
        continue;
      }
      skills.set(parsed.name, {
        ...parsed,
        path: skillPath,
      });
    } catch (error) {
      console.warn(`Failed to load skill at ${skillPath}: ${error.message}`);
    }
  }

  return skills;
};

export const formatSkillsPrompt = (skills) => {
  if (!skills.length) {
    return "";
  }

  const blocks = skills.map((skill) => {
    const lines = [
      `Skill: ${skill.name}`,
      skill.description ? `Description: ${skill.description}` : null,
      `Instructions: ${skill.instructions}`,
      skill.do?.length ? `Do: ${skill.do.join("; ")}` : null,
      skill.dont?.length ? `Dont: ${skill.dont.join("; ")}` : null,
      skill.tool_guidelines?.length
        ? `Tool Guidelines: ${skill.tool_guidelines.join("; ")}`
        : null,
      skill.examples?.length ? `Examples: ${skill.examples.join("; ")}` : null,
    ].filter(Boolean);

    return lines.join("\n");
  });

  return `\n\nLoaded Skills:\n${blocks.join("\n\n")}`;
};

export const resolveSkills = ({ skillMap, requestedSkills, fallbackSkills }) => {
  const resolved = [];
  const missing = [];
  const names = requestedSkills.length ? requestedSkills : fallbackSkills;

  for (const name of names) {
    const skill = skillMap.get(name);
    if (skill) {
      resolved.push(skill);
    } else {
      missing.push(name);
    }
  }

  return { resolved, missing };
};
