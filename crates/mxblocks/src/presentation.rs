//! Additive presentation metadata. Legacy renderers ignore it; senders supply fallback text.
use alloc::{format, string::String, vec::Vec};
use serde::Deserialize;
use serde_json::{Map, Value};

#[derive(Deserialize)]
struct Author {
    name: String,
    at: Option<Time>,
    detail: Option<String>,
    avatar: Option<Avatar>,
}
#[derive(Deserialize)]
struct Avatar {
    url: String,
    #[serde(default = "avatar_size")]
    size: u16,
}
fn avatar_size() -> u16 {
    32
}
#[derive(Deserialize)]
struct Badge {
    text: String,
    #[serde(rename = "tone")]
    _tone: Option<Tone>,
}
fn bounded(text: &str, cap: usize) -> bool {
    !text.trim().is_empty() && text.chars().count() <= cap
}

/// Credential-free HTTPS or a bounded Matrix content URI; no data, SVG, or inline content.
fn avatar_url(url: &str) -> bool {
    if url.len() > 2048
        || url.chars().any(|character| {
            character.is_whitespace() || character.is_control() || character == '\\'
        })
    {
        return false;
    }
    if let Some(rest) = url.strip_prefix("mxc://") {
        return url.len() <= 255
            && rest.split_once('/').is_some_and(|(host, media)| {
                !host.is_empty()
                    && host
                        .bytes()
                        .all(|byte| byte.is_ascii_alphanumeric() || b".:-[]".contains(&byte))
                    && !media.is_empty()
                    && media
                        .bytes()
                        .all(|byte| byte.is_ascii_alphanumeric() || b"_-".contains(&byte))
            });
    }
    url.strip_prefix("https://").is_some_and(|rest| {
        let authority = rest.split(['/', '?', '#']).next().unwrap_or_default();
        !authority.is_empty()
            && !authority.contains('@')
            && authority
                .bytes()
                .all(|byte| byte.is_ascii_alphanumeric() || b".:-[]".contains(&byte))
    })
}

#[derive(Deserialize)]
#[serde(rename_all = "kebab-case")]
enum Layout {
    Default,
    CompactRow,
}

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
enum Tone {
    Neutral,
    Positive,
    Warning,
    Negative,
}

#[derive(Deserialize)]
#[serde(untagged)]
enum Time {
    Number(serde_json::Number),
    Text(String),
}
#[derive(Deserialize)]
#[serde(rename_all = "kebab-case")]
enum Icon {
    #[serde(rename = "signal-0")]
    Signal0,
    #[serde(rename = "signal-1")]
    Signal1,
    #[serde(rename = "signal-2")]
    Signal2,
    #[serde(rename = "signal-3")]
    Signal3,
    #[serde(rename = "signal-4")]
    Signal4,
}
#[derive(Deserialize)]
struct Field {
    icon: Option<Icon>,
}

#[derive(Deserialize)]
struct Presentation {
    #[serde(default, deserialize_with = "optional_present")]
    layout: Option<Layout>,
    #[serde(default, deserialize_with = "optional_present")]
    author: Option<Author>,
    #[serde(default, deserialize_with = "optional_present")]
    badge: Option<Badge>,
    fallback: Option<String>,
    cards: Option<Vec<Self>>,
    preview_lines: Option<u8>,
    fields: Option<Vec<Field>>,
}

// Omitted metadata is allowed; an explicit null is not valid metadata.
fn optional_present<'de, Data: Deserialize<'de>, Deserializer: serde::Deserializer<'de>>(
    deserializer: Deserializer,
) -> Result<Option<Data>, Deserializer::Error> {
    Data::deserialize(deserializer).map(Some)
}

pub(super) fn validate(object: &Map<String, Value>) -> Result<(), String> {
    let presentation: Presentation = serde_json::from_value(Value::Object(object.clone()))
        .map_err(|error| format!("invalid presentation metadata: {error}"))?;
    validate_metadata(&presentation)
}

fn validate_metadata(presentation: &Presentation) -> Result<(), String> {
    let bad = |field| format!("invalid presentation {field}");
    if presentation
        .preview_lines
        .is_some_and(|lines| !(1..=20).contains(&lines))
    {
        return Err(bad("preview_lines (1..20)"));
    }
    if let Some(author) = &presentation.author {
        if author.at.as_ref().is_some_and(|at| match at {
            Time::Number(number) => number.as_f64().is_none(),
            Time::Text(text) => !bounded(text, 64),
        }) {
            return Err(bad("author.at"));
        }
        if !bounded(&author.name, 120)
            || author
                .detail
                .as_ref()
                .is_some_and(|detail| !bounded(detail, 200))
        {
            return Err(bad("author text"));
        }
        if author
            .avatar
            .as_ref()
            .is_some_and(|avatar| !avatar_url(&avatar.url) || !(1..=64).contains(&avatar.size))
        {
            return Err(bad("avatar (mxc/https, size 1..64)"));
        }
    }
    if presentation
        .badge
        .as_ref()
        .is_some_and(|badge| !bounded(&badge.text, 80))
    {
        return Err(bad("badge"));
    }
    if (presentation.author.is_some()
        || presentation.badge.is_some()
        || presentation.preview_lines.is_some()
        || presentation
            .fields
            .as_ref()
            .is_some_and(|fields| fields.iter().any(|field| field.icon.is_some()))
        || matches!(presentation.layout, Some(Layout::CompactRow)))
        && !presentation
            .fallback
            .as_ref()
            .is_some_and(|text| bounded(text, 500))
    {
        return Err(bad("fallback required"));
    }
    if let Some(cards) = &presentation.cards {
        for card in cards {
            validate_metadata(card)?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    #[test]
    fn approved_fields_are_typed_bounded_and_need_fallback() {
        for value in [
            json!({"type":"card","title":"Example","author":{"name":"Example","detail":"Nov 29","at":"2026-11-29T09:00:00Z"},"fallback":"Example Nov 29"}),
            json!({"type":"markdown","text":"Full example","preview_lines":3,"fallback":"Full example"}),
            json!({"type":"card","title":"Example","fields":[{"label":"Level","value":"High","icon":"signal-4"}],"fallback":"Level High"}),
        ] {
            assert!(validate(value.as_object().unwrap()).is_ok());
            let mut missing = value.clone();
            missing.as_object_mut().unwrap().remove("fallback");
            assert!(validate(missing.as_object().unwrap()).is_err());
        }
        for invalid in [
            json!({"preview_lines":0,"fallback":"Example"}),
            json!({"preview_lines":21,"fallback":"Example"}),
            json!({"preview_lines":1.5,"fallback":"Example"}),
            json!({"fields":[{"icon":"arbitrary"}],"fallback":"Example"}),
            json!({"author":{"name":"Example","at":{}},"fallback":"Example"}),
        ] {
            assert!(validate(invalid.as_object().unwrap()).is_err());
        }
    }

    #[test]
    fn unknown_layout_and_tone_are_refused() {
        for invalid in [
            json!({"type":"card","title":"Example","layout":"invented","fallback":"Example"}),
            json!({"type":"card","title":"Example","badge":{"text":"Open","tone":"invented"},"fallback":"Example"}),
            json!({"type":"cards","cards":[{"title":"Example","layout":"invented","fallback":"Example"}]}),
            json!({"type":"cards","cards":[{"title":"Example","badge":{"text":"Open","tone":"invented"},"fallback":"Example"}]}),
        ] {
            assert!(validate(invalid.as_object().unwrap()).is_err());
        }
    }

    #[test]
    fn avatar_schemes_credentials_and_size_are_bounded() {
        for url in ["https://example.org/avatar.png", "mxc://example.org/media"] {
            assert!(avatar_url(url));
        }
        for url in [
            "http://example.org/a",
            "data:image/svg+xml,example",
            "javascript:example",
            "https://user:pass@example.org/a",
            "https://example.org\\@evil.org/a",
            "mxc://example.org/../a",
        ] {
            assert!(!avatar_url(url), "{url}");
        }
        for size in [0, 65, 65535] {
            assert!(validate(json!({"author":{"name":"Example","avatar":{"url":"https://example.org/a","size":size}},"fallback":"Example"}).as_object().unwrap()).is_err());
        }
        assert!(!avatar_url(&format!(
            "https://example.org/{}",
            "x".repeat(2048)
        )));
    }
    #[test]
    fn additive_metadata_requires_text_fallback_and_legacy_shape_survives() {
        let mut card = json!({"type":"card","title":"Example","layout":"compact-row","badge":{"text":"Open"},"author":{"name":"Example"},"fallback":"Example — Open — Example"});
        assert!(validate(card.as_object().unwrap()).is_ok());
        let original: crate::Rich =
            serde_json::from_value(json!({"v":1,"blocks":[card.clone()]})).unwrap();
        assert!(original.validate().is_ok());
        for key in ["layout", "badge", "author"] {
            card.as_object_mut().unwrap().remove(key);
        }
        let legacy: crate::Rich =
            serde_json::from_value(json!({"v":1,"blocks":[card.clone()]})).unwrap();
        assert!(legacy.validate().is_ok());
        assert_eq!(
            card.get("fallback"),
            Some(&json!("Example — Open — Example"))
        );
        card.as_object_mut()
            .unwrap()
            .insert("badge".into(), json!({"text":"Open"}));
        card.as_object_mut().unwrap().remove("fallback");
        assert!(validate(card.as_object().unwrap()).is_err());
    }
}
