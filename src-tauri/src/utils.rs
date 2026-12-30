use rusqlite::Connection;

/// Round a float to 2 decimal places for monetary values.
pub fn money(v: f64) -> f64 {
    (v * 100.0).round() / 100.0
}

/// Add a column to a table if it doesn't already exist.
pub fn ensure_column(
    conn: &Connection,
    table: &str,
    column: &str,
    ddl: &str,
) -> Result<(), String> {
    let sql = format!("PRAGMA table_info({table})");
    let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
    let exists = stmt
        .query_map([], |r| r.get::<_, String>(1))
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?
        .iter()
        .any(|n| n == column);
    if !exists {
        let sql = format!("ALTER TABLE {table} ADD COLUMN {column} {ddl}");
        conn.execute(&sql, []).map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Normalize Arabic/English text for forgiving search:
/// unify alef/ya/ta-marbuta forms, strip tashkeel & tatweel, lowercase and collapse spaces.
pub fn normalize_search_text(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for ch in input.chars() {
        match ch {
            'أ' | 'إ' | 'آ' | 'ٱ' | 'ا' => out.push('ا'),
            'ى' | 'ي' | 'ئ' => out.push('ي'),
            'ة' | 'ه' | 'ھ' => out.push('ه'),
            'ؤ' | 'و' => out.push('و'),
            'ـ' | '\u{064B}'..='\u{065F}' | '\u{0670}' => {}
            c if c.is_whitespace() => out.push(' '),
            c => out.extend(c.to_lowercase()),
        }
    }
    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Escape SQLite LIKE wildcards so user input is treated literally.
pub fn escape_like(input: &str) -> String {
    input
        .replace('\\', "\\\\")
        .replace('%', "\\%")
        .replace('_', "\\_")
}

/// Register the `norm(text)` SQL helper on a connection (idempotent).
pub fn register_db_functions(conn: &Connection) -> Result<(), String> {
    use rusqlite::functions::FunctionFlags;
    conn.create_scalar_function(
        "norm",
        1,
        FunctionFlags::SQLITE_UTF8 | FunctionFlags::SQLITE_DETERMINISTIC,
        |ctx| {
            let value = ctx.get::<String>(0)?;
            Ok(normalize_search_text(&value))
        },
    )
    .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalize_arabic_variants() {
        assert_eq!(normalize_search_text("أَلْبَان قَلِيل الدَّسَم"), "البان قليل الدسم");
        assert_eq!(normalize_search_text("مُؤسسة"), "موسسه");
        assert_eq!(normalize_search_text("  ABC   Def  "), "abc def");
    }

    #[test]
    fn escape_like_wildcards() {
        assert_eq!(escape_like("50%_\\off"), "50\\%\\_\\\\off");
    }
}
