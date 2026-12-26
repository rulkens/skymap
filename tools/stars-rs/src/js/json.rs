//! `JSON.stringify` number text. Header JSON is hashed into the chunk file names, so every
//! number must print as JS prints it, so the file names match the shipped bake: `10` not `10.0`, `1e+21` not `1e21`, `1e-7` not `0.0000001`.

/// Below 2^53 every digit of an integral f64 is significant, so its exact text is JS's text.
const EXACT_INTEGER_LIMIT: f64 = 9007199254740992.0;
/// Enough fraction digits to print any f64 exactly (the longest expansion has 767 significant digits).
const EXACT_DIGITS: usize = 767;

/// ECMAScript `Number::toString` (radix 10) as `JSON.stringify` emits it; non-finite → `null`.
pub(crate) fn js_number(x: f64) -> String {
    if !x.is_finite() {
        return "null".into();
    }
    if x == 0.0 {
        return "0".into(); // −0 too
    }
    if x.fract() == 0.0 && x.abs() < EXACT_INTEGER_LIMIT {
        return format!("{x:.0}");
    }
    let (digits, n) = shortest_digits(x.abs());
    let k = digits.len() as i32;
    let body = if k <= n && n <= 21 {
        digits + &"0".repeat((n - k) as usize)
    } else if 0 < n && n <= 21 {
        format!("{}.{}", &digits[..n as usize], &digits[n as usize..])
    } else if -6 < n && n <= 0 {
        format!("0.{}{}", "0".repeat(-n as usize), digits)
    } else {
        let point = if k == 1 {
            String::new()
        } else {
            format!(".{}", &digits[1..])
        };
        let sign = if n - 1 < 0 { '-' } else { '+' };
        format!("{}{point}e{sign}{}", &digits[..1], (n - 1).abs())
    };
    if x < 0.0 {
        format!("-{body}")
    } else {
        body
    }
}

/// The spec's `s` and `n` (x = 0.s × 10^n): the fewest digits that round-trip, the closer
/// candidate, and on an exact halfway tie the even one.
fn shortest_digits(x: f64) -> (String, i32) {
    let (mut digits, exponent) = split_exp(&format!("{x:e}"));
    // Rust's shortest form breaks a halfway tie upward (78.303863525390625 → …063, JS …062).
    let (exact, exact_exponent) = split_exp(&format!("{x:.EXACT_DIGITS$e}"));
    let k = digits.len();
    let tail = exact.as_bytes();
    if exact_exponent == exponent && tail[k] == b'5' && tail[k + 1..].iter().all(|&b| b == b'0') {
        let mut even = exact.as_bytes()[..k].to_vec();
        let last = even[k - 1];
        if (last - b'0') % 2 == 1 {
            // An odd last digit of 9 would carry into a shorter string, which `{:e}` would have found.
            even[k - 1] = last + 1;
        }
        digits = String::from_utf8(even).expect("ASCII digits");
    }
    (digits, exponent + 1)
}

/// `"d.ddde±x"` → (`"dddd"`, x).
fn split_exp(sci: &str) -> (String, i32) {
    let (mantissa, exponent) = sci
        .split_once('e')
        .expect("LowerExp always writes an exponent");
    let digits = mantissa.chars().filter(|&c| c != '.').collect();
    (digits, exponent.parse().expect("integral exponent"))
}

#[cfg(test)]
mod tests {
    use super::*;

    // The literals are the exact decimal expansions of the f32 halfway cases under test.
    #[allow(clippy::excessive_precision)]
    #[test]
    fn js_number_matches_json_stringify() {
        let cases: [(f64, &str); 14] = [
            (0.16, "0.16"),
            (10.0, "10"),
            (12000.0, "12000"),
            (1e21, "1e+21"),
            (1e-7, "1e-7"),
            (0.000001, "0.000001"),
            (-0.0, "0"),
            (-5.905, "-5.905"),
            (1.5e300, "1.5e+300"),
            (123456789012345680000.0, "123456789012345680000"),
            // An f32 value: exactly halfway between two 16-digit strings, JS keeps the even one.
            (78.303863525390625, "78.30386352539062"),
            (24.800308227539062, "24.800308227539062"),
            // Today's index header (`star-catalog/v2/stars.ae004fc2.bin`): cellEdge and a 17-digit origin.
            (23.2426878040486, "23.2426878040486"),
            (-11806.207463346236, "-11806.207463346236"),
        ];
        for (x, text) in cases {
            assert_eq!(js_number(x), text, "{x:e}");
        }
    }
}
