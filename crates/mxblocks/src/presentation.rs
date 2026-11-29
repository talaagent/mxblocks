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

/// A bounded Matrix content URI; remote URLs never reach an image sink.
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
    false
}

#[derive(Deserialize)]
#[serde(rename_all = "kebab-case")]
enum Layout {
    Default,
    CompactRow,
    Chips,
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
    Urgent,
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
    #[serde(default, deserialize_with = "optional_present")]
    tone: Option<Tone>,
    #[serde(default, deserialize_with = "optional_present")]
    copyable: Option<bool>,
    icon: Option<Icon>,
}

#[derive(Deserialize)]
struct CardTime {
    at: Time,
    #[serde(rename = "format")]
    _format: TimeFormat,
}
#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
enum TimeFormat {
    Relative,
    Date,
    Short,
}
#[derive(Deserialize)]
struct LinkChip {
    title: Option<String>,
    url: Option<String>,
}

#[derive(Deserialize)]
struct Presentation {
    #[serde(rename = "type")]
    kind: Option<String>,
    #[serde(default, deserialize_with = "optional_present")]
    time: Option<CardTime>,
    #[serde(default, deserialize_with = "optional_present")]
    expandable: Option<bool>,
    sources: Option<Vec<LinkChip>>,
    #[serde(default, deserialize_with = "optional_present")]
    copyable: Option<bool>,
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

fn valid_time(at: &Time) -> bool {
    const MIN: i64 = 946_684_800_000;
    const MAX: i64 = 7_258_118_400_000;
    match at {
        Time::Number(number) => number
            .as_f64()
            .is_some_and(|millis| (946_684_800_000.0..7_258_118_400_000.0).contains(&millis)),
        Time::Text(text) => {
            if text.len() > 40
                || text
                    .get(..10)
                    .is_none_or(|date| date.parse::<jiff::civil::Date>().is_err())
            {
                return false;
            }
            let timestamp = text
                .parse::<jiff::Timestamp>()
                .ok()
                .or_else(|| {
                    text.parse::<jiff::civil::DateTime>()
                        .ok()
                        .and_then(|datetime| datetime.to_zoned(jiff::tz::TimeZone::UTC).ok())
                        .map(|zoned| zoned.timestamp())
                })
                .or_else(|| {
                    text.parse::<jiff::civil::Date>()
                        .ok()
                        .and_then(|date| date.at(0, 0, 0, 0).to_zoned(jiff::tz::TimeZone::UTC).ok())
                        .map(|zoned| zoned.timestamp())
                });
            timestamp.is_some_and(|timestamp| (MIN..MAX).contains(&timestamp.as_millisecond()))
        }
    }
}

pub(super) fn validate(object: &Map<String, Value>) -> Result<(), String> {
    let presentation: Presentation = serde_json::from_value(Value::Object(object.clone()))
        .map_err(|error| format!("invalid presentation metadata: {error}"))?;
    validate_metadata(&presentation)
}

fn validate_metadata(presentation: &Presentation) -> Result<(), String> {
    let bad = |field| format!("invalid presentation {field}");
    if presentation
        .time
        .as_ref()
        .is_some_and(|time| !valid_time(&time.at))
    {
        return Err(bad("time"));
    }
    if matches!(presentation.layout, Some(Layout::Chips)) {
        if presentation.kind.as_deref() != Some("sources") {
            return Err(bad("chip layout requires sources"));
        }
        let sources = presentation
            .sources
            .as_ref()
            .ok_or_else(|| bad("chip sources"))?;
        if sources.is_empty()
            || sources.len() > 10
            || sources.iter().any(|source| {
                !source
                    .title
                    .as_ref()
                    .is_some_and(|title| bounded(title, 320))
                    || source.url.as_ref().is_some_and(|url| !https_link(url))
            })
        {
            return Err(bad("chip links"));
        }
    }

    if presentation
        .preview_lines
        .is_some_and(|lines| !(1..=20).contains(&lines))
    {
        return Err(bad("preview_lines (1..20)"));
    }
    if let Some(author) = &presentation.author {
        if author.at.as_ref().is_some_and(|at| !valid_time(at)) {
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
            return Err(bad("avatar (mxc, size 1..64)"));
        }
    }
    if presentation
        .badge
        .as_ref()
        .is_some_and(|badge| !bounded(&badge.text, 80))
    {
        return Err(bad("badge"));
    }
    if (presentation.time.is_some()
        || presentation.expandable.is_some()
        || matches!(presentation.layout, Some(Layout::Chips))
        || presentation.copyable == Some(true)
        || presentation.author.is_some()
        || presentation.badge.is_some()
        || presentation.preview_lines.is_some()
        || presentation.fields.as_ref().is_some_and(|fields| {
            fields.iter().any(|field| {
                field.icon.is_some() || field.copyable == Some(true) || field.tone.is_some()
            })
        })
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

// Same absolute, credential-free URL policy as the CommonMark link target
// validator in lib/markdown.ts, narrowed to HTTPS for link chips.
fn https_link(value: &str) -> bool {
    if value.len() > 2048
        || value.chars().any(|character| {
            character.is_control() || character.is_whitespace() || character == '\\'
        })
        || !value.to_ascii_lowercase().starts_with("https://")
    {
        return false;
    }
    let authority = value
        .split_once("://")
        .map(|(_, rest)| rest.split(['/', '?', '#']).next().unwrap_or_default())
        .unwrap_or_default();
    if authority.contains('@') {
        return false;
    }
    url::Url::parse(value).is_ok_and(|url| {
        url.scheme() == "https"
            && url.host_str().is_some()
            && url.username().is_empty()
            && url.password().is_none()
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    #[test]
    fn author_time_requires_iso_date_or_bounded_milliseconds() {
        for value in [
            json!(946_684_800_000_i64),
            json!(7_258_118_399_999_i64),
            json!("2000-01-01"),
            json!("2026-11-29T09:00:00Z"),
            json!("2026-11-29T09:00:00+08:00"),
        ] {
            let time: Time = serde_json::from_value(value).unwrap();
            assert!(valid_time(&time));
        }
        for value in [
            json!(946_684_799_999_i64),
            json!(7_258_118_400_000_i64),
            json!("2200-01-01"),
            json!("1999-12-31T23:59:59Z"),
            json!("09:00:00"),
            json!(946_684_800_000_i64.to_string()),
            json!("2026-02-30"),
            json!("not a date"),
        ] {
            let time: Time = serde_json::from_value(value).unwrap();
            assert!(!valid_time(&time));
        }
    }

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
    fn urgent_preserves_legacy_field_and_fallback() {
        let wire = json!({"type":"card","title":"Example","fields":[{"label":"Level","value":"Urgent","icon":"urgent"}],"fallback":"Level Urgent"});
        assert!(validate(wire.as_object().unwrap()).is_ok());
        let legacy = json!({"type":"card","title":"Example","fields":[{"label":"Level","value":"Urgent"}],"fallback":"Level Urgent"});
        assert!(validate(legacy.as_object().unwrap()).is_ok());
    }
    #[test]
    fn copyable_is_boolean_and_degrades_to_displayed_text() {
        for wire in [
            json!({"type":"code","code":"abc123","copyable":true,"fallback":"abc123"}),
            json!({"type":"card","title":"Example","fields":[{"label":"SHA","value":"abc123","copyable":true}],"fallback":"SHA abc123"}),
        ] {
            assert!(validate(wire.as_object().unwrap()).is_ok());
        }
        for wire in [
            json!({"copyable":"true"}),
            json!({"copyable":null}),
            json!({"fields":[{"copyable":1}]}),
        ] {
            assert!(validate(wire.as_object().unwrap()).is_err());
        }
        let legacy = json!({"type":"code","code":"abc123","fallback":"abc123"});
        assert!(validate(legacy.as_object().unwrap()).is_ok());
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
        assert!(avatar_url("mxc://example.org/media"));
        for url in [
            "https://example.org/avatar.png",
            "//example.org/avatar.png",
            "http://example.org/a",
            "data:image/svg+xml,example",
            "javascript:example",
            "https://user:pass@example.org/a",
            "https://@example.org/a",
            "https://example.org\\@evil.org/a",
            "mxc://example.org/../a",
        ] {
            assert!(!avatar_url(url), "{url}");
            let payload: crate::Rich = serde_json::from_value(json!({"v":1,"blocks":[{"type":"card","title":"Example","author":{"name":"Example","avatar":{"url":url}},"fallback":"Example"}]})).unwrap();
            assert!(payload.validate().is_err(), "{url}");
        }
        for size in [0, 65, 65535] {
            assert!(validate(json!({"author":{"name":"Example","avatar":{"url":"mxc://example.org/a","size":size}},"fallback":"Example"}).as_object().unwrap()).is_err());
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

#[cfg(test)]
mod approved_tests {
    use super::*;
    use serde_json::json;
    #[test]
    fn link_chip_urls_are_https_absolute_credential_free_and_need_fallback() {
        for url in [
            "http://example.org/a",
            "javascript:alert(1)",
            "data:text/html,example",
            "//example.org/a",
            "https://user:pass@example.org/a",
            "https://@example.org/a",
            "https://example.org\\@evil.example/a",
        ] {
            let wire = json!({"type":"sources","layout":"chips","sources":[{"title":"Example","url":url}],"fallback":"Example"});
            assert!(validate(wire.as_object().unwrap()).is_err(), "{url}");
        }
        let mut wire = json!({"type":"sources","layout":"chips","sources":[{"title":"Example","url":"https://example.org/a"},{"title":"Plain label"}],"fallback":"Example Plain label"});
        assert!(validate(wire.as_object().unwrap()).is_ok());
        wire.as_object_mut().unwrap().remove("fallback");
        assert!(validate(wire.as_object().unwrap()).is_err());
    }
    #[test]
    fn times_tones_and_expansion_are_typed_and_degrade() {
        for wire in [
            json!({"type":"card","title":"Example","time":{"at":"2026-11-29T10:00:00Z","format":"short"},"fallback":"Example Nov 29"}),
            json!({"type":"markdown","text":"Example","preview_lines":3,"expandable":false,"fallback":"Example"}),
            json!({"type":"card","title":"Example","fields":[{"label":"Check","value":"Failed","tone":"negative"}],"fallback":"Check Failed"}),
        ] {
            assert!(validate(wire.as_object().unwrap()).is_ok());
        }
        for wire in [
            json!({"time":{"at":"not a time","format":"date"},"fallback":"Example"}),
            json!({"time":{"at":"2026-11-29","format":"script"},"fallback":"Example"}),
            json!({"expandable":"false"}),
            json!({"fields":[{"tone":"script"}]}),
        ] {
            assert!(validate(wire.as_object().unwrap()).is_err());
        }
        for legacy in [
            json!({"type":"card","title":"Example","fallback":"Example Nov 29"}),
            json!({"type":"markdown","text":"Example","fallback":"Example"}),
        ] {
            assert!(validate(legacy.as_object().unwrap()).is_ok());
        }
    }
}
