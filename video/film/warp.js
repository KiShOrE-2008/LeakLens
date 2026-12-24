// 60 s cut: maps output time to film time. The city opening (0-5 s) and the street ending (last 6 s) keep full speed;
// everything between, where the pipes are shown, runs slower, with a 1.5 s ease at each end. audio.py has the same map.
const A = 5, B = 54, FA = 5, FB = 34, D = 1.5, R = (FB - FA - D) / (B - A - D);
const ease = u => u < D ? u - (1 - R) * u * u / (2 * D) : D * (1 + R) / 2 + R * (u - D);
export const warp60 = T => T <= A ? T : T >= B ? T - (B - FB) : T < (A + B) / 2 ? FA + ease(T - A) : FB - ease(B - T);
