/** The fields `boot` reads from the `Network.*`, `Page.screencastFrame` and `Runtime.consoleAPICalled` events. */
export type BootEventParams = {
  readonly requestId: string;
  readonly timestamp: number; // monotonic seconds, the phone's own clock
  readonly wallTime: number; // epoch seconds, on `requestWillBeSent` only
  readonly type: string; // resource type of a request, console level of a console call
  readonly request: { readonly url: string };
  readonly response: { readonly status: number; readonly mimeType: string };
  readonly encodedDataLength: number;
  readonly errorText: string;
  readonly args: readonly { readonly value?: unknown }[];
  readonly data: string; // base64 jpeg of a screencast frame
  readonly sessionId: number; // screencast frame ack id
  readonly metadata: { readonly timestamp: number }; // epoch seconds
};
