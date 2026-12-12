//! A durable choice's shared presentation and selection constraints.
use alloc::{collections::BTreeSet, string::String, vec::Vec};
use serde::{Deserialize, Serialize};

/// The maximum option count in an MSC3381 projection.
pub const MAX_CHOICE_OPTIONS: usize = 20;

/// A single selection or a bounded set of selections.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum ChoiceMode {
    /// Select one option.
    Single,
    /// Select any allowed set of options.
    Multi,
}

/// One option in a choice, in display order.
#[derive(Clone, Debug, PartialEq, Eq, Deserialize, Serialize)]
pub struct ChoiceOption {
    /// Stable identifier in its containing scope.
    pub id: String,
    /// Label shown in the option list.
    pub label: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    /// Additional plain-text information about the option.
    pub detail: Option<String>,
}

/// The content of a v1 `choice` block. The application owns voting and results.
#[derive(Clone, Debug, PartialEq, Eq, Deserialize, Serialize)]
pub struct Choice {
    /// Stable identifier in its containing scope.
    pub id: String,
    /// Question shown above the options.
    pub question: String,
    /// Ordered set of available options.
    pub options: Vec<ChoiceOption>,
    /// Whether the choice allows more than one selection.
    pub mode: ChoiceMode,
    /// Maximum number of options in one response.
    pub max_selections: usize,
    /// Plain text for renderers that do not support the block.
    pub fallback: String,
}

fn valid_id(id: &str, max: usize) -> bool {
    !id.is_empty()
        && id.len() <= max
        && id
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'_' | b'-'))
}

fn valid_text(text: &str, max: usize) -> bool {
    !text.trim().is_empty()
        && text.chars().count() <= max
        && text
            .chars()
            .all(|character| !character.is_control() || matches!(character, '\n' | '\t'))
}

impl Choice {
    /// Check this definition before publishing.
    ///
    /// # Errors
    /// An identifier, text field, option list or selection limit is invalid.
    pub fn validate(&self) -> Result<(), &'static str> {
        if !valid_id(&self.id, 64)
            || !valid_text(&self.question, 256)
            || !valid_text(&self.fallback, crate::MAX_FALLBACK)
        {
            return Err("choice block: invalid id, question or fallback");
        }
        if !(2..=MAX_CHOICE_OPTIONS).contains(&self.options.len()) {
            return Err("choice block: expected 2 to 20 options");
        }
        let allowed = match self.mode {
            ChoiceMode::Single => self.max_selections == 1,
            ChoiceMode::Multi => (2..=self.options.len()).contains(&self.max_selections),
        };
        if !allowed {
            return Err("choice block: invalid selection limit for its mode");
        }
        let mut seen = BTreeSet::new();
        for option in &self.options {
            if !valid_id(&option.id, 32)
                || !seen.insert(option.id.as_str())
                || !valid_text(&option.label, crate::MAX_LABEL)
                || option
                    .detail
                    .as_ref()
                    .is_some_and(|detail| !valid_text(detail, 256))
            {
                return Err("choice block: invalid option or duplicate option id");
            }
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use crate::{Block, Rich};

    #[test]
    fn choice_round_trips_and_rejects_invalid_constraints() {
        let fixture = include_str!("../tests/fixtures/rich/12-choice.json");
        let rich = Rich::parse(fixture).unwrap();
        let mut choice = rich.blocks.first().unwrap().as_choice().unwrap();
        assert_eq!(Block::choice(choice.clone()).unwrap(), rich.blocks[0]);
        choice.max_selections = 2;
        assert!(Block::choice(choice.clone()).is_err());
        choice.mode = super::ChoiceMode::Multi;
        assert!(Block::choice(choice.clone()).is_ok());
        let first = choice.options.first().unwrap().clone();
        *choice.options.last_mut().unwrap() = first;
        assert!(Block::choice(choice).is_err());
    }
}
