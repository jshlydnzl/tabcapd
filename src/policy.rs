//! Tab eligibility and the recently used tab budget.

use std::collections::HashSet;

pub const DEFAULT_KEEP_LOADED: usize = 3;

/// One tab snapshot. Approval applies to the page shown in the current snapshot.
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Tab {
    pub id: u32,
    pub last_active_ms: u64,
    pub approved: bool,
    pub active: bool,
    pub pinned: bool,
    pub audible: bool,
    pub discarded: bool,
}

/// Returns older eligible tabs to unload, oldest first.
///
/// Protected and already unloaded tabs don't count toward the budget. Duplicate
/// IDs are ignored because their protection flags cannot be trusted. When times
/// match, the lower ID is selected first.
pub fn select_tabs_to_unload(tabs: &[Tab], keep_loaded: usize) -> Vec<u32> {
    let mut seen = HashSet::new();
    let duplicates: HashSet<_> = tabs
        .iter()
        .filter_map(|tab| (!seen.insert(tab.id)).then_some(tab.id))
        .collect();
    let mut eligible: Vec<_> = tabs
        .iter()
        .filter(|tab| {
            tab.approved
                && !tab.active
                && !tab.pinned
                && !tab.audible
                && !tab.discarded
                && !duplicates.contains(&tab.id)
        })
        .collect();
    eligible.sort_unstable_by_key(|tab| (tab.last_active_ms, tab.id));
    let excess = eligible.len().saturating_sub(keep_loaded);
    eligible
        .into_iter()
        .take(excess)
        .map(|tab| tab.id)
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tab(id: u32, last_active_ms: u64) -> Tab {
        Tab {
            id,
            last_active_ms,
            approved: true,
            active: false,
            pinned: false,
            audible: false,
            discarded: false,
        }
    }

    #[test]
    fn keeps_the_three_most_recent_eligible_tabs_loaded() {
        let tabs = [
            tab(5, 50),
            tab(2, 20),
            tab(4, 40),
            tab(1, 10),
            tab(6, 60),
            tab(3, 30),
        ];
        assert_eq!(select_tabs_to_unload(&tabs, DEFAULT_KEEP_LOADED), [1, 2, 3]);
    }

    #[test]
    fn protected_tabs_never_count_or_get_selected() {
        let tabs = [
            Tab {
                active: true,
                ..tab(10, 0)
            },
            Tab {
                pinned: true,
                ..tab(11, 0)
            },
            Tab {
                audible: true,
                ..tab(12, 0)
            },
            Tab {
                approved: false,
                ..tab(13, 0)
            },
            Tab {
                discarded: true,
                ..tab(14, 0)
            },
            tab(1, 10),
            tab(2, 20),
            tab(3, 30),
            tab(4, 40),
        ];
        assert_eq!(select_tabs_to_unload(&tabs, DEFAULT_KEEP_LOADED), [1]);
        assert_eq!(select_tabs_to_unload(&tabs, 0), [1, 2, 3, 4]);
    }

    #[test]
    fn leaves_tabs_alone_at_or_below_budget() {
        assert!(select_tabs_to_unload(&[], 3).is_empty());
        let tabs = [tab(1, 10), tab(2, 20)];
        assert!(select_tabs_to_unload(&tabs, 3).is_empty());
        assert!(select_tabs_to_unload(&tabs, 2).is_empty());
    }

    #[test]
    fn orders_timestamp_ties_by_id_independent_of_input_order() {
        let tabs = [tab(3, 10), tab(1, 10), tab(2, 10)];
        assert_eq!(select_tabs_to_unload(&tabs, 1), [1, 2]);
    }

    #[test]
    fn skips_duplicate_ids_even_if_only_one_copy_is_protected() {
        let tabs = [
            tab(1, 10),
            Tab {
                active: true,
                ..tab(1, 12)
            },
            tab(2, 20),
            tab(3, 30),
            tab(3, 31),
        ];
        assert_eq!(select_tabs_to_unload(&tabs, 0), [2]);
    }
}
