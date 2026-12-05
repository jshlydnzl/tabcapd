//! Local messages between the browser extension and the Rust policy.

use serde::{Deserialize, Serialize};
use std::io::{self, Read, Write};
use tabcapd::policy::{select_tabs_to_unload, Tab, DEFAULT_KEEP_LOADED};

const MAX_REQUEST_BYTES: usize = 256 * 1024;

#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "snake_case", deny_unknown_fields)]
enum Request {
    Ping {},
    Select { tabs: Vec<Tab> },
}

#[derive(Serialize)]
#[serde(tag = "type", rename_all = "snake_case")]
enum Response {
    Pong {},
    Selection { ids: Vec<u32> },
}

// Chrome launches a fresh host for each sendNativeMessage call.
pub fn serve(mut input: impl Read, mut output: impl Write) -> io::Result<()> {
    let mut header = [0; 4];
    input.read_exact(&mut header)?;
    let len = u32::from_ne_bytes(header) as usize;
    if !(1..=MAX_REQUEST_BYTES).contains(&len) {
        return Err(io::ErrorKind::InvalidData.into());
    }

    let mut body = vec![0; len];
    input.read_exact(&mut body)?;
    let response = match serde_json::from_slice(&body).map_err(io::Error::other)? {
        Request::Ping {} => Response::Pong {},
        Request::Select { tabs } => Response::Selection {
            ids: select_tabs_to_unload(&tabs, DEFAULT_KEEP_LOADED),
        },
    };
    let reply = serde_json::to_vec(&response).map_err(io::Error::other)?;
    output.write_all(&(reply.len() as u32).to_ne_bytes())?;
    output.write_all(&reply)?;
    output.flush()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{json, Value};

    fn frame(body: &[u8]) -> Vec<u8> {
        [(body.len() as u32).to_ne_bytes().as_slice(), body].concat()
    }

    fn exchange(request: Value) -> Value {
        let mut reply = Vec::new();
        serve(
            frame(&request.to_string().into_bytes()).as_slice(),
            &mut reply,
        )
        .unwrap();
        assert_eq!(
            u32::from_ne_bytes(reply[..4].try_into().unwrap()) as usize,
            reply.len() - 4
        );
        serde_json::from_slice(&reply[4..]).unwrap()
    }

    #[test]
    fn answers_connection_check() {
        assert_eq!(exchange(json!({"type":"ping"})), json!({"type":"pong"}));
    }

    #[test]
    fn runs_the_real_policy() {
        let tabs: Vec<_> = (1..=6)
            .map(|id| {
                json!({
                    "id":id, "last_active_ms":id, "approved":true, "active":id == 1,
                    "pinned":id == 2, "audible":false, "discarded":false,
                })
            })
            .collect();
        assert_eq!(
            exchange(json!({"type":"select","tabs":tabs})),
            json!({"type":"selection","ids":[3]}),
        );
    }

    #[test]
    fn rejects_bad_frames_and_extra_fields_without_a_reply() {
        let oversized = ((MAX_REQUEST_BYTES as u32) + 1).to_ne_bytes();
        let mut fields = json!({
            "id": 1, "last_active_ms": 10, "approved": true, "active": false,
            "pinned": false, "audible": false, "discarded": false,
        });
        fields["url"] = json!("https://example.invalid");
        let with_url = json!({"type":"select","tabs":[fields]});
        for request in [
            &oversized[..],
            &[8, 0, 0, 0, b'{'],
            &frame(br#"{"type":"unknown"}"#),
            &frame(br#"{"type":"ping","url":"https://example.invalid"}"#),
            &frame(with_url.to_string().as_bytes()),
        ] {
            let mut reply = Vec::new();
            assert!(serve(request, &mut reply).is_err());
            assert!(reply.is_empty());
        }
    }
}
