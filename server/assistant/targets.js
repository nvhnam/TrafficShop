// Daily energy targets, computed in code with a visible trace (R1, R2).
// The model never computes them. Two policies:
// - "activity" (default): Mifflin-St Jeor BMR times an activity factor, adjusted
//   for the goal, with a minimum for weight loss.
// - "bmr": Mifflin-St Jeor BMR with goal ranges (15 to 25% below for weight
//   loss, 10 to 20% above for weight gain) and no activity factor.
// Set TARGET_POLICY to choose one. A dietitian should review either before use.

export const GOALS = {
  loseWeight: "Lose weight",
  gainWeight: "Gain weight",
  maintainWeight: "Maintain weight",
  none: "No goal",
};

// The Vietnamese words of the working (lang "vi"). The numbers are the same.
const VI = {
  goals: {
    loseWeight: "Giảm cân",
    gainWeight: "Tăng cân",
    maintainWeight: "Giữ cân",
    none: "Không có mục tiêu",
  },
  activity: {
    sedentary: "ít vận động (ít hoặc không tập thể dục)",
    light: "vận động nhẹ (tập 1 đến 3 ngày mỗi tuần)",
    moderate: "vận động vừa (tập 3 đến 5 ngày mỗi tuần)",
    active: "vận động nhiều (tập 6 đến 7 ngày mỗi tuần)",
  },
  rules: {
    activity: {
      loseWeight: "thấp hơn nhu cầu năng lượng mỗi ngày 15 đến 20%",
      gainWeight: "cao hơn nhu cầu năng lượng mỗi ngày 10 đến 15%",
      maintainWeight: "bằng nhu cầu năng lượng mỗi ngày",
      none: "bằng nhu cầu năng lượng mỗi ngày (chưa chọn mục tiêu)",
    },
    bmr: {
      loseWeight: "thấp hơn BMR 15 đến 25%",
      gainWeight: "cao hơn BMR 10 đến 20%",
      maintainWeight: "bằng BMR",
      none: "bằng BMR (chưa chọn mục tiêu)",
    },
  },
  problems: {
    age: "tuổi từ 18 đến 100 (công thức dành cho người trưởng thành)",
    sex: "giới tính nam hoặc nữ (công thức cần thông tin này)",
    height: "chiều cao từ 120 đến 230 cm",
    weight: "cân nặng từ 30 đến 250 kg",
    goal: "mục tiêu",
  },
};

// Common activity factors for a BMR from Mifflin-St Jeor.
export const ACTIVITY_LEVELS = {
  sedentary: { label: "sedentary (little or no exercise)", factor: 1.2 },
  light: { label: "lightly active (exercise 1 to 3 days a week)", factor: 1.375 },
  moderate: { label: "moderately active (exercise 3 to 5 days a week)", factor: 1.55 },
  active: { label: "very active (exercise 6 to 7 days a week)", factor: 1.725 },
};

export const POLICIES = {
  activity: {
    id: "activity",
    source: "BMR from Mifflin-St Jeor (1990), times an activity factor, adjusted for the goal",
    usesActivity: true,
    goals: {
      loseWeight: { factors: [0.8, 0.85], rule: "15 to 20% below the daily energy need" },
      gainWeight: { factors: [1.1, 1.15], rule: "10 to 15% above the daily energy need" },
      maintainWeight: { factors: [1, 1], rule: "equal to the daily energy need" },
      none: { factors: [1, 1], rule: "equal to the daily energy need (no goal set)" },
    },
    // A common minimum for weight loss without medical supervision.
    minimumKcal: { female: 1200, male: 1500 },
  },
  bmr: {
    id: "bmr",
    source: "BMR from Mifflin-St Jeor (1990), adjusted for the goal, with no activity factor",
    usesActivity: false,
    goals: {
      loseWeight: { factors: [0.75, 0.85], rule: "15 to 25% below BMR" },
      gainWeight: { factors: [1.1, 1.2], rule: "10 to 20% above BMR" },
      maintainWeight: { factors: [1, 1], rule: "equal to BMR" },
      none: { factors: [1, 1], rule: "equal to BMR (no goal set)" },
    },
    minimumKcal: null,
  },
};

export const defaultPolicyId = () =>
  Object.hasOwn(POLICIES, process.env.TARGET_POLICY ?? "") ? process.env.TARGET_POLICY : "activity";

const GOAL_WORDS = {
  loseweight: "loseWeight", lose: "loseWeight", "lose weight": "loseWeight",
  gainweight: "gainWeight", gain: "gainWeight", "gain weight": "gainWeight",
  maintainweight: "maintainWeight", maintain: "maintainWeight", "maintain weight": "maintainWeight",
  none: "none", "": "none", "no goal": "none",
};

// Accepts the store's profile form ({age, gender, height, weight, goal, activity})
// and returns clean values with a list of problems (R4: say what is missing).
// problemKeys names the same problems, for the Vietnamese message.
export function normalizeProfile(raw = {}) {
  const problems = [];
  const problemKeys = [];
  const age = Number(raw.age);
  const weightKg = Number(raw.weightKg ?? raw.weight);
  const heightCm = Number(raw.heightCm ?? raw.height);
  const g = String(raw.gender ?? raw.sex ?? "").trim().toLowerCase();
  const sex = g === "male" || g === "m" ? "male" : g === "female" || g === "f" ? "female" : null;
  const goal = GOAL_WORDS[String(raw.goal ?? "").trim().toLowerCase()] ?? null;
  const activity = Object.hasOwn(ACTIVITY_LEVELS, raw.activity ?? "") ? raw.activity : null;
  const problem = (key, text) => {
    problemKeys.push(key);
    problems.push(text);
  };
  if (!Number.isFinite(age) || age < 18 || age > 100) problem("age", "age from 18 to 100 years (the equation is for adults)");
  if (!sex) problem("sex", "gender, male or female (the equation needs it)");
  if (!Number.isFinite(heightCm) || heightCm < 120 || heightCm > 230) problem("height", "height from 120 to 230 cm");
  if (!Number.isFinite(weightKg) || weightKg < 30 || weightKg > 250) problem("weight", "weight from 30 to 250 kg");
  if (!goal) problem("goal", "goal");
  return { age, sex, heightCm, weightKg, goal: goal ?? "none", activity, problems, problemKeys };
}

export function mifflinStJeor({ sex, age, weightKg, heightCm }, lang = "en") {
  const s = sex === "female" ? -161 : 5;
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + s;
  const vi = lang === "vi";
  const trace =
    `BMR = 10 x ${weightKg} kg + 6.25 x ${heightCm} cm - 5 x ${age} ${vi ? "tuổi" : "years"} ${s < 0 ? "- 161" : "+ 5"}` +
    ` = ${Math.round(bmr)} kcal ${vi ? "mỗi ngày" : "per day"} (Mifflin-St Jeor).`;
  return { bmr, trace };
}

// lang "vi" gives the message, the goal and the working in Vietnamese.
export function dailyTargets(rawProfile, policyId = defaultPolicyId(), lang = "en") {
  const policy = POLICIES[policyId] ?? POLICIES.activity;
  const vi = lang === "vi";
  const p = normalizeProfile(rawProfile);
  if (p.problems.length) {
    const message = vi
      ? `Để tính mục tiêu mỗi ngày, hồ sơ cần có: ${p.problemKeys.map((k) => VI.problems[k]).join("; ")}.`
      : `To compute daily targets, the profile needs: ${p.problems.join("; ")}.`;
    return { ok: false, policy: policy.id, missing: p.problems, message };
  }
  const { bmr, trace: bmrTrace } = mifflinStJeor(p, lang);
  const trace = [bmrTrace];
  let need = bmr;
  let activity = null;
  if (policy.usesActivity) {
    activity = p.activity ?? "sedentary";
    const a = ACTIVITY_LEVELS[activity];
    need = bmr * a.factor;
    trace.push(
      vi
        ? `Nhu cầu năng lượng mỗi ngày = ${Math.round(bmr)} x ${a.factor} (${VI.activity[activity]}${p.activity ? "" : ", giả định vì hồ sơ chưa có mức vận động"}) = ${Math.round(need)} kcal.`
        : `Daily energy need = ${Math.round(bmr)} x ${a.factor} (${a.label}${p.activity ? "" : ", assumed because the profile has no activity level"}) = ${Math.round(need)} kcal.`
    );
  }
  const rule = policy.goals[p.goal];
  let min = Math.round(need * rule.factors[0]);
  let max = Math.round(need * rule.factors[1]);
  const range = () => (min === max ? `${min}` : vi ? `${min} đến ${max}` : `${min} to ${max}`);
  trace.push(
    vi
      ? `${VI.goals[p.goal]}: ${VI.rules[policy.id][p.goal]}, nên mục tiêu là ${range()} kcal mỗi ngày.`
      : `${GOALS[p.goal]}: ${rule.rule}, so ${range()} kcal per day.`
  );
  const floor = policy.minimumKcal?.[p.sex];
  if (floor && p.goal === "loseWeight" && min < floor) {
    min = floor;
    max = Math.max(max, floor);
    trace.push(
      vi
        ? `Nâng lên ít nhất ${floor} kcal mỗi ngày, mức tối thiểu thường dùng khi giảm cân không có giám sát y tế: ${range()} kcal.`
        : `Raised to at least ${floor} kcal per day, a common minimum for weight loss without medical supervision: ${range()} kcal.`
    );
  }
  return {
    ok: true,
    policy: policy.id,
    source: policy.source,
    goal: p.goal,
    goalLabel: vi ? VI.goals[p.goal] : GOALS[p.goal],
    activity,
    activityLabel: activity ? (vi ? VI.activity[activity] : ACTIVITY_LEVELS[activity].label) : null,
    bmr: Math.round(bmr),
    need: Math.round(need),
    min,
    max,
    trace,
  };
}
