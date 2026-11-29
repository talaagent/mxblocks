//! Shared credential-free HTTPS validation and safe CommonMark construction.
use alloc::{format, string::String};

/// An absolute, bounded, credential-free HTTPS URL, normalized by the URL parser.
pub fn https_url(value: &str) -> Option<String> {
    if value.len() > 2048
        || value.chars().any(|character| {
            character.is_control() || character.is_whitespace() || character == '\\'
        })
        || !value.to_ascii_lowercase().starts_with("https://")
    {
        return None;
    }
    let authority = value.split_once("://")?.1.split(['/', '?', '#']).next()?;
    if authority.contains('@') {
        return None;
    }
    let parsed = url::Url::parse(value).ok()?;
    (parsed.scheme() == "https"
        && parsed.host_str().is_some()
        && parsed.username().is_empty()
        && parsed.password().is_none())
    .then(|| parsed.into())
}

/// Treat the label as literal text and the destination as HTTPS data, never markup.
/// An invalid destination retains the escaped label without creating a link.
pub fn markdown_link(label: &str, destination: &str) -> String {
    let mut escaped = String::new();
    for character in label.chars() {
        if character.is_ascii_punctuation() {
            escaped.push('\\');
        }
        escaped.push(if character.is_control() {
            ' '
        } else {
            character
        });
    }
    let Some(url) = https_url(destination) else {
        return escaped;
    };
    format!(
        "[{escaped}]({})",
        url.replace('(', "%28").replace(')', "%29")
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn destinations_are_https_without_userinfo_or_control_characters() {
        for value in [
            "http://example.org/a",
            "javascript:alert(1)",
            "data:text/html,example",
            "//example.org/a",
            "https://user@example.org/a",
            "https://@example.org/a",
            "https://example.org/a\n",
        ] {
            assert!(https_url(value).is_none());
        }
        assert_eq!(
            https_url("https://example.org/a").as_deref(),
            Some("https://example.org/a")
        );
    }
    #[test]
    fn labels_cannot_inject_markup_and_parentheses_cannot_escape_destinations() {
        assert_eq!(
            markdown_link("[CI](evil)", "https://example.org/a(b)"),
            "[\\[CI\\]\\(evil\\)](https://example.org/a%28b%29)"
        );
        assert_eq!(
            markdown_link("**literal**", "javascript:alert(1)"),
            "\\*\\*literal\\*\\*"
        );
    }
}
